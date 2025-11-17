import { useState, useEffect } from 'react';
import { getTasks, createTask, assignTask, reassignTask, completeTask, updateTask, deleteTask, getMembers } from '../api';

function TaskManagement({ selectedGarden, selectedTeam }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [assignmentResult, setAssignmentResult] = useState(null);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    priority: 'Medium',
    status: 'In Progress',
    estimated_hours: 0,
    required_skills: ''
  });
  const [skillOptions, setSkillOptions] = useState([]);
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [manualSkill, setManualSkill] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [filtered, setFiltered] = useState([]);

  // Add a skill to both selectedSkills and skillOptions (avoids duplicates)
  const addSkill = (skill) => {
    if (!skill) return;
    const s = String(skill).trim();
    if (!s) return;
    setSelectedSkills(prev => prev.includes(s) ? prev : [...prev, s]);
    setSkillOptions(prev => {
      const set = new Set(prev);
      set.add(s);
      return Array.from(set).sort();
    });
    setShowSuggestions(false);
  };

  useEffect(() => {
    if (!manualSkill) {
      setFiltered(skillOptions.slice());
    } else {
      const q = manualSkill.toLowerCase();
      setFiltered(skillOptions.filter(s => s.toLowerCase().includes(q)));
    }
  }, [manualSkill, skillOptions]);

  useEffect(() => {
    if (selectedTeam) {
      loadTasks();
      loadSkillOptions();
    } else if (selectedGarden) {
      loadGardenTasks();
      loadGardenSkillOptions();
    } else {
      setTasks([]);
      setSkillOptions([]);
    }
  }, [selectedTeam, selectedGarden]);

  // Clear assignment result and any snackbar when user switches garden/team
  useEffect(() => {
    setAssignmentResult(null);
    setSnackbar({ open: false, message: '', severity: 'info' });
  }, [selectedTeam, selectedGarden]);

  const showSnackbar = (message, severity = 'info', duration = 5000) => {
    setSnackbar({ open: true, message: String(message), severity });
    if (duration > 0) {
      setTimeout(() => setSnackbar({ open: false, message: '', severity: 'info' }), duration);
    }
  };

  const loadTasks = async () => {
    setLoading(true);
    try {
      const response = await getTasks({ team_id: selectedTeam, include_unassigned: true });
      let tasksData = response.data || [];
      // try to fetch members for this team to map assigned_to -> name
      try {
        const membersRes = await getMembers(selectedTeam);
        const members = membersRes.data || [];
        const memberMap = {};
        members.forEach(m => { memberMap[m.id] = m.name; });
        tasksData = tasksData.map(t => ({ ...t, assigned_member_name: t.assigned_member_name || memberMap[t.assigned_to] || null }));
      } catch (e) {
        // ignore member lookup failures
      }
      setTasks(tasksData);
    } catch (error) {
      console.error('Failed to load tasks:', error);
      showSnackbar('Failed to load tasks', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadGardenTasks = async () => {
    setLoading(true);
    try {
      // Get all tasks for teams in the garden by fetching via garden parameter
      const response = await getTasks({ garden_id: selectedGarden, include_unassigned: true });
      let tasksData = response.data || [];
      // fetch all members and map ids -> names
      try {
        const membersRes = await getMembers();
        const members = membersRes.data || [];
        const memberMap = {};
        members.forEach(m => { memberMap[m.id] = m.name; });
        tasksData = tasksData.map(t => ({ ...t, assigned_member_name: t.assigned_member_name || memberMap[t.assigned_to] || null }));
      } catch (e) {
        // ignore
      }
      setTasks(tasksData);
    } catch (error) {
      console.error('Failed to load tasks:', error);
      showSnackbar('Failed to load tasks', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadSkillOptions = async () => {
    if (!selectedTeam) return setSkillOptions([]);
    try {
      const res = await getMembers(selectedTeam);
      const members = res.data || [];
      const skillsSet = new Set();
      members.forEach(m => {
        if (!m.skills) return;
        try {
          // skills stored as JSON string in DB often
          const parsed = typeof m.skills === 'string' ? JSON.parse(m.skills) : m.skills;
          if (Array.isArray(parsed)) parsed.forEach(s => skillsSet.add(String(s).trim()));
        } catch (e) {
          // fallback: comma-separated
          String(m.skills).split(',').map(s => s.trim()).filter(Boolean).forEach(s => skillsSet.add(s));
        }
      });
      setSkillOptions(Array.from(skillsSet).sort());
    } catch (error) {
      console.error('Failed to load skills from members:', error);
      setSkillOptions([]);
    }
  };

  const loadGardenSkillOptions = async () => {
    if (!selectedGarden) return setSkillOptions([]);
    try {
      // Get all members from all teams in the garden
      const res = await getMembers(); // Get all members
      const members = res.data || [];
      const skillsSet = new Set();
      members.forEach(m => {
        if (!m.skills) return;
        try {
          // skills stored as JSON string in DB often
          const parsed = typeof m.skills === 'string' ? JSON.parse(m.skills) : m.skills;
          if (Array.isArray(parsed)) parsed.forEach(s => skillsSet.add(String(s).trim()));
        } catch (e) {
          // fallback: comma-separated
          String(m.skills).split(',').map(s => s.trim()).filter(Boolean).forEach(s => skillsSet.add(s));
        }
      });
      setSkillOptions(Array.from(skillsSet).sort());
    } catch (error) {
      console.error('Failed to load skills from members:', error);
      setSkillOptions([]);
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    try {
      // Combine selected skills and manual skill (if provided)
      const combinedSkills = [...selectedSkills];
      if (manualSkill && manualSkill.trim()) {
        combinedSkills.push(...manualSkill.split(',').map(s => s.trim()).filter(Boolean));
      }

      const taskData = {
        ...formData,
        team_id: selectedTeam || null, // Use selectedTeam if available, otherwise null (garden-level task)
        required_skills: combinedSkills.length > 0 ? JSON.stringify(combinedSkills) : null
      };
      const response = await createTask(taskData);
      
      // Reload appropriate tasks
      if (selectedTeam) {
        await loadTasks();
      } else if (selectedGarden) {
        await loadGardenTasks();
      }
      resetForm();
      
      // Auto-assign if team is selected and backend didn't already auto-assign
      if (selectedTeam && !response.data.assigned_to) {
        try {
          const assignResponse = await assignTask(response.data.id, selectedTeam);
          setAssignmentResult(assignResponse.data);
          setTimeout(() => setAssignmentResult(null), 5000);
          if (selectedTeam) {
            await loadTasks();
          } else if (selectedGarden) {
            await loadGardenTasks();
          }
        } catch (assignError) {
          console.error('Auto-assignment failed:', assignError);
        }
      }
    } catch (error) {
      console.error('Failed to create task:', error);
      showSnackbar('Failed to create task', 'error');
    }
  };

  const handleAssign = async (taskId) => {
    try {
      const response = await assignTask(taskId, selectedTeam);
      setAssignmentResult(response.data);
      setTimeout(() => setAssignmentResult(null), 5000);
      await loadTasks();
      // show success snackbar with assigned member name if available
      const assignedName = response.data?.assigned_member_name || (response.data?.assigned_member_id ? `Member #${response.data.assigned_member_id}` : null);
      if (assignedName) showSnackbar(`Assigned to ${assignedName}`, 'success');
    } catch (error) {
      console.error('Failed to assign task:', error);
      const msg = error.response?.data?.detail || error.message || 'Failed to assign task';
      showSnackbar(msg, 'error');
    }
  };

  const handleReassign = async (taskId) => {
    try {
      const response = await reassignTask(taskId, selectedTeam);
      setAssignmentResult(response.data);
      setTimeout(() => setAssignmentResult(null), 5000);
      // Also set status to "In Progress"
      await updateTask(taskId, { status: 'In Progress' });
      await loadTasks();
      const assignedName = response.data?.assigned_member_name || (response.data?.assigned_member_id ? `Member #${response.data.assigned_member_id}` : null);
      if (assignedName) showSnackbar(`Assigned to ${assignedName}`, 'success');
    } catch (error) {
      console.error('Failed to reassign task:', error);
      const msg = error.response?.data?.detail || error.message || 'Failed to reassign task';
      showSnackbar(msg, 'error');
    }
  };

  const handleComplete = async (taskId) => {
    try {
      await completeTask(taskId);
      await loadTasks();
    } catch (error) {
      console.error('Failed to complete task:', error);
      showSnackbar('Failed to complete task', 'error');
    }
  };

  const handleStatusChange = async (taskId, newStatus) => {
    try {
      await updateTask(taskId, { status: newStatus });
      // Reload tasks based on current context
      if (selectedTeam) {
        await loadTasks();
      } else if (selectedGarden) {
        await loadGardenTasks();
      }
    } catch (error) {
      console.error('Failed to update task:', error);
      showSnackbar('Failed to update task', 'error');
    }
  };

  const handleReassignToSecondFairest = async (taskId) => {
    try {
      // Debug: show context and intent
      console.debug('handleReassignToSecondFairest called', { taskId, selectedTeam, selectedGarden });
      // Call reassignTask with second_fairest=true to reassign to member with second highest fairness score
      console.debug('Calling reassignTask for task', taskId, 'with second_fairest=true');
      const response = await reassignTask(taskId, null, { second_fairest: true });
      setAssignmentResult(response.data);
      setTimeout(() => setAssignmentResult(null), 5000);
      // Also set status to "In Progress"
      await updateTask(taskId, { status: 'In Progress' });
      // Reload tasks based on current context
      if (selectedTeam) {
        await loadTasks();
      } else if (selectedGarden) {
        await loadGardenTasks();
      }
      const assignedName = response.data?.assigned_member_name || (response.data?.assigned_member_id ? `Member #${response.data.assigned_member_id}` : null);
      if (assignedName) showSnackbar(`Assigned to ${assignedName}`, 'success');
    } catch (error) {
      console.error('Failed to reassign task:', error);
      console.error('Error response:', error.response);
      const detail = error.response?.data?.detail || '';
      const lower = String(detail).toLowerCase();
      if (lower.includes('no suitable member') || lower.includes('no active members') || lower.includes('no suitable member found')) {
        // Show a non-blocking snackbar instead of alert
        showSnackbar('Task has been assigned to the same person because no skill match found.', 'warning');
      } else {
        const msg = detail || error.message || 'Failed to reassign task';
        showSnackbar(msg, 'error');
      }
    }
  };

  const handleDelete = async (taskId) => {
    if (!confirm('Are you sure you want to delete this task?')) return;
    try {
      await deleteTask(taskId);
      // Remove the deleted task from local state immediately
      setTasks(prev => prev.filter(t => t.id !== taskId));
    } catch (error) {
      console.error('Failed to delete task:', error);
      const msg = error.response?.data?.detail || error.message || 'Failed to delete task';
      showSnackbar(msg, 'error');
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      priority: 'Medium',
      status: 'In Progress',
      estimated_hours: 0,
      required_skills: ''
    });
    setShowForm(false);
    setSelectedSkills([]);
    setManualSkill('');
  };

  if (!selectedTeam && !selectedGarden) {
    return (
      <div className="task-management">
        <h2>Task Management</h2>
        <p>Please select a garden to manage tasks.</p>
      </div>
    );
  }

  return (
    <div className="task-management">
      {/* Snackbar */}
      {snackbar.open && (
        <div className={`snackbar snackbar-${snackbar.severity}`} role="status" aria-live="polite">
          {snackbar.message}
          <button className="snackbar-close" onClick={() => setSnackbar({ open: false, message: '', severity: 'info' })}>×</button>
        </div>
      )}
      <div className="page-header">
        <h2>Task Management {selectedTeam ? '' : '- ' + (selectedGarden ? 'Garden Level' : '')}</h2>
        <button onClick={() => setShowForm(true)} className="btn-primary">
          Create Task
        </button>
      </div>

      {assignmentResult && (
        <div className="assignment-result success">
          <h4>Task Assigned Successfully!</h4>
          <p><strong>Assigned to:</strong> {assignmentResult.assigned_member_name}</p>
          <p><strong>Algorithm:</strong> {assignmentResult.algorithm}</p>
          <p><strong>Score Breakdown:</strong></p>
          <ul>
            <li>Availability: {(assignmentResult.score_breakdown.availability * 100).toFixed(0)}%</li>
            <li>Performance: {(assignmentResult.score_breakdown.performance_score * 100).toFixed(0)}%</li>
            <li>Current Tasks: {assignmentResult.score_breakdown.current_tasks}</li>
            <li>Skill Match: {(assignmentResult.score_breakdown.skill_match_factor * 100).toFixed(0)}%</li>
            <li>Final Score: {assignmentResult.score_breakdown.final_score.toFixed(3)}</li>
          </ul>
          <p><strong>Explanation:</strong> {assignmentResult.explanation}</p>
        </div>
      )}

      {showForm && (
        <div className="modal">
          <div className="modal-content">
            <h3>Create Task</h3>
            <form onSubmit={handleCreateTask}>
              <div className="form-group">
                <label>Title:</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Description:</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows="3"
                />
              </div>
              <div className="form-group">
                <label>Priority:</label>
                <select
                  value={formData.priority}
                  onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
              <div className="form-group">
                <label>Estimated Hours:</label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={formData.estimated_hours}
                  onChange={(e) => setFormData({ ...formData, estimated_hours: parseFloat(e.target.value) })}
                />
              </div>
              <div className="form-group">
                <label>Required Skills:</label>
                <div style={{display: 'flex', gap: '8px', flexDirection: 'column'}}>
                  {/* Custom multi-select with suggestions + full-list toggle */}
                  <div style={{position: 'relative'}}>
                    <input
                      type="text"
                      value={manualSkill}
                      onChange={(e) => setManualSkill(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (!manualSkill) return;
                          const items = manualSkill.split(',').map(s => s.trim()).filter(Boolean);
                          items.forEach(it => addSkill(it));
                          setManualSkill('');
                        } else if (e.key === 'ArrowDown') {
                          setShowSuggestions(true);
                        }
                      }}
                      placeholder="Type to search or add skills, press Enter to add"
                      aria-label="Required skills"
                      style={{width: '100%', paddingRight: '32px'}}
                    />

                    <button
                      type="button"
                      aria-label="Show all skills"
                      onClick={() => {
                        // toggle full list
                        setShowSuggestions(prev => !prev);
                        if (!showSuggestions) setFiltered(skillOptions.slice());
                      }}
                      style={{position: 'absolute', right: '4px', top: '4px'}}
                      className="btn-small"
                    >▾</button>

                    {showSuggestions && (
                      <div style={{position: 'absolute', zIndex: 50, background: 'white', border: '1px solid #ccc', width: '100%', maxHeight: '200px', overflowY: 'auto'}}>
                        {(filtered.length === 0) ? (
                          <div style={{padding: '8px'}}>No matches</div>
                        ) : (
                          filtered.map(s => (
                            <div key={s} style={{padding: '8px', cursor: 'pointer'}} onMouseDown={(e) => { e.preventDefault(); addSkill(s); }}>
                              {s}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  <div style={{display: 'flex', gap: '8px'}}>
                    <button type="button" onClick={() => {
                      if (!manualSkill) return;
                      const items = manualSkill.split(',').map(s => s.trim()).filter(Boolean);
                      items.forEach(it => addSkill(it));
                      setManualSkill('');
                    }} className="btn-secondary">Add</button>
                  </div>

                  {selectedSkills.length > 0 && (
                    <div className="selected-skills">
                      {selectedSkills.map(s => (
                        <span key={s} className="skill-tag">{s} <button type="button" onClick={() => setSelectedSkills(selectedSkills.filter(x => x !== s))}>×</button></span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn-primary">Create & Auto-Assign</button>
                <button type="button" onClick={resetForm} className="btn-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {loading ? (
        <p>Loading...</p>
      ) : (
        <div className="tasks-sections">
          {/* In Progress Tasks Section */}
          <div className="tasks-section">
            <h3>In Progress Tasks</h3>
            <div className="tasks-table">
              <table>
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Assigned To</th>
                    <th>Estimated Hours</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.filter(t => t.status !== 'Completed').length === 0 ? (
                    <tr>
                      <td colSpan="7">No in-progress tasks</td>
                    </tr>
                  ) : (
                    tasks.filter(t => t.status !== 'Completed').map(task => (
                      <tr key={task.id}>
                        <td>
                          <strong>{task.title}</strong>
                          {task.description && <div className="task-description">{task.description}</div>}
                        </td>
                        <td>
                          <span className={`priority priority-${task.priority.toLowerCase()}`}>
                            {task.priority}
                          </span>
                        </td>
                        <td>
                          <span className="status-badge" style={{
                            color: task.status === 'In Progress' ? '#ff9800' : '#27ae60',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '0.85rem',
                            fontWeight: '500'
                          }}>
                            {task.status}
                          </span>
                        </td>
                        <td>{task.assigned_member_name ? task.assigned_member_name : (task.assigned_to ? `Member #${task.assigned_to}` : 'Unassigned')}</td>
                        <td>{task.estimated_hours}h</td>
                        <td>{new Date(task.created_at).toLocaleDateString()}</td>
                        <td>
                          <div className="action-buttons">
                            <button 
                              onClick={() => handleReassignToSecondFairest(task.id)} 
                              className="btn-small btn-info"
                              title="Reassign to member with second highest fairness score"
                            >
                              Reassign
                            </button>
                            <button 
                              onClick={() => handleStatusChange(task.id, 'Completed')}
                              className="btn-small btn-success"
                              title="Mark as completed"
                            >
                              Complete
                            </button>
                            <button onClick={() => handleDelete(task.id)} className="btn-small btn-danger">
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Completed Tasks Section */}
          <div className="tasks-section">
            <h3>Completed Tasks</h3>
            <div className="tasks-table">
              <table>
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Assigned To</th>
                    <th>Estimated Hours</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.filter(t => t.status === 'Completed').length === 0 ? (
                    <tr>
                      <td colSpan="7">No completed tasks</td>
                    </tr>
                  ) : (
                    tasks.filter(t => t.status === 'Completed').map(task => (
                      <tr key={task.id}>
                        <td>
                          <strong>{task.title}</strong>
                          {task.description && <div className="task-description">{task.description}</div>}
                        </td>
                        <td>
                          <span className={`priority priority-${task.priority.toLowerCase()}`}>
                            {task.priority}
                          </span>
                        </td>
                        <td>
                          <span className="status-badge" style={{
                            color: '#27ae60',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '0.85rem',
                            fontWeight: '500'
                          }}>
                            {task.status}
                          </span>
                        </td>
                        <td>{task.assigned_member_name ? task.assigned_member_name : (task.assigned_to ? `Member #${task.assigned_to}` : 'Unassigned')}</td>
                        <td>{task.estimated_hours}h</td>
                        <td>{new Date(task.created_at).toLocaleDateString()}</td>
                        <td>
                          <div className="action-buttons">
                            <button onClick={() => handleDelete(task.id)} className="btn-small btn-danger">
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TaskManagement;

