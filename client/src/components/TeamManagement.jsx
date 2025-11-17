import { useState, useEffect } from 'react';
import { getMembers, createMember, updateMember, deleteMember, getTeam, getTeams, createTeam } from '../api';

function TeamManagement({ selectedGarden, selectedTeam }) {
  const [members, setMembers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [teamInfo, setTeamInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showMemberForm, setShowMemberForm] = useState(false);
  const [showTeamForm, setShowTeamForm] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [memberFormData, setMemberFormData] = useState({
    name: '',
    skills: '',
    availability_status: 1.0,
    performance_score: 0.0,
    current_task_count: 0
  });
  const [teamFormData, setTeamFormData] = useState({
    name: '',
    thread: '',
    team_lead: '',
    budgeted_headcount: 0,
    actual_headcount: 0
  });

  useEffect(() => {
    if (selectedTeam) {
      loadTeamData();
    } else if (selectedGarden) {
      loadTeamsData();
    } else {
      setMembers([]);
      setTeams([]);
      setTeamInfo(null);
    }
  }, [selectedTeam, selectedGarden]);

  const loadTeamsData = async () => {
    setLoading(true);
    try {
      const res = await getTeams(selectedGarden);
      setTeams(res.data);
    } catch (error) {
      console.error('Failed to load teams:', error);
      alert('Failed to load teams');
    } finally {
      setLoading(false);
    }
  };

  const loadTeamData = async () => {
    setLoading(true);
    try {
      const [membersRes, teamRes] = await Promise.all([
        getMembers(selectedTeam),
        getTeam(selectedTeam)
      ]);
      setMembers(membersRes.data);
      setTeamInfo(teamRes.data);
    } catch (error) {
      console.error('Failed to load data:', error);
      alert('Failed to load team data');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    try {
      await createTeam({
        ...teamFormData,
        garden_id: selectedGarden
      });
      await loadTeamsData();
      resetTeamForm();
    } catch (error) {
      console.error('Failed to create team:', error);
      alert('Failed to create team: ' + (error.response?.data?.detail || error.message));
    }
  };

  const handleCreateMember = async (e) => {
    e.preventDefault();
    try {
      if (editingMember) {
        await updateMember(editingMember.id, memberFormData);
      } else {
        await createMember({
          ...memberFormData,
          team_id: selectedTeam,
          skills: memberFormData.skills ? JSON.stringify(memberFormData.skills.split(',').map(s => s.trim())) : null
        });
      }
      await loadTeamData();
      resetMemberForm();
    } catch (error) {
      console.error('Failed to save member:', error);
      alert('Failed to save team member');
    }
  };

  const handleEditMember = (member) => {
    setEditingMember(member);
    setMemberFormData({
      name: member.name,
      skills: member.skills ? (typeof member.skills === 'string' && member.skills.startsWith('[') 
        ? JSON.parse(member.skills).join(', ') 
        : member.skills) : '',
      availability_status: member.availability_status,
      performance_score: member.performance_score,
      current_task_count: member.current_task_count
    });
    setShowMemberForm(true);
  };

  const handleDeleteMember = async (id) => {
    if (!confirm('Are you sure you want to deactivate this member?')) return;
    try {
      await deleteMember(id);
      await loadTeamData();
    } catch (error) {
      console.error('Failed to delete member:', error);
      alert('Failed to delete team member');
    }
  };

  const resetMemberForm = () => {
    setMemberFormData({
      name: '',
      skills: '',
      availability_status: 1.0,
      performance_score: 0.0,
      current_task_count: 0
    });
    setEditingMember(null);
    setShowMemberForm(false);
  };

  const resetTeamForm = () => {
    setTeamFormData({
      name: '',
      thread: '',
      team_lead: '',
      budgeted_headcount: 0,
      actual_headcount: 0
    });
    setShowTeamForm(false);
  };

  // View teams in the garden when no team is selected
  if (!selectedTeam && selectedGarden) {
    return (
      <div className="team-management">
        <div className="page-header">
          <h2>Team Management</h2>
          <button onClick={() => setShowTeamForm(true)} className="btn-primary">
            Add Team
          </button>
        </div>

        {showTeamForm && (
          <div className="modal">
            <div className="modal-content">
              <h3>Create New Team</h3>
              <form onSubmit={handleCreateTeam}>
                <div className="form-group">
                  <label>Team Name:</label>
                  <input
                    type="text"
                    value={teamFormData.name}
                    onChange={(e) => setTeamFormData({ ...teamFormData, name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Thread:</label>
                  <input
                    type="text"
                    value={teamFormData.thread}
                    onChange={(e) => setTeamFormData({ ...teamFormData, thread: e.target.value })}
                    placeholder="e.g., Backend, Frontend, DevOps"
                  />
                </div>
                <div className="form-group">
                  <label>Team Lead:</label>
                  <input
                    type="text"
                    value={teamFormData.team_lead}
                    onChange={(e) => setTeamFormData({ ...teamFormData, team_lead: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Budgeted Headcount:</label>
                  <input
                    type="number"
                    min="0"
                    value={teamFormData.budgeted_headcount}
                    onChange={(e) => setTeamFormData({ ...teamFormData, budgeted_headcount: parseInt(e.target.value) })}
                  />
                </div>
                <div className="form-group">
                  <label>Actual Headcount:</label>
                  <input
                    type="number"
                    min="0"
                    value={teamFormData.actual_headcount}
                    onChange={(e) => setTeamFormData({ ...teamFormData, actual_headcount: parseInt(e.target.value) })}
                  />
                </div>
                <div className="form-actions">
                  <button type="submit" className="btn-primary">Create</button>
                  <button type="button" onClick={resetTeamForm} className="btn-secondary">Cancel</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {loading ? (
          <p>Loading teams...</p>
        ) : teams.length === 0 ? (
          <div className="empty-state">
            <p>No teams in this garden yet. Click "Add Team" to create one.</p>
          </div>
        ) : (
          <div className="teams-grid">
            {teams.map(team => (
              <div key={team.id} className="team-card">
                <h3>{team.name}</h3>
                <p><strong>Lead:</strong> {team.team_lead || 'N/A'}</p>
                <p><strong>Thread:</strong> {team.thread || 'N/A'}</p>
                <p><strong>Headcount:</strong> {team.actual_headcount || 0} / {team.budgeted_headcount || 0}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // View members in the selected team
  if (!selectedTeam) {
    return (
      <div className="team-management">
        <h2>Team Management</h2>
        <p>Please select a garden and team to manage members.</p>
      </div>
    );
  }
  return (
    <div className="team-management">
      <div className="page-header">
        <h2>Team Management</h2>
        {teamInfo && <p className="team-info">Team: {teamInfo.name} | Lead: {teamInfo.team_lead || 'N/A'}</p>}
        <button onClick={() => setShowMemberForm(true)} className="btn-primary">
          Add Member
        </button>
      </div>

      {showMemberForm && (
        <div className="modal">
          <div className="modal-content">
            <h3>{editingMember ? 'Edit Member' : 'Add Member'}</h3>
            <form onSubmit={handleCreateMember}>
              <div className="form-group">
                <label>Name:</label>
                <input
                  type="text"
                  value={memberFormData.name}
                  onChange={(e) => setMemberFormData({ ...memberFormData, name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Skills (comma-separated):</label>
                <input
                  type="text"
                  value={memberFormData.skills}
                  onChange={(e) => setMemberFormData({ ...memberFormData, skills: e.target.value })}
                  placeholder="e.g., frontend, react, javascript"
                />
              </div>
              <div className="form-group">
                <label>Availability Status (0.0 - 1.0):</label>
                <input
                  type="number"
                  min="0"
                  max="1"
                  step="0.01"
                  value={memberFormData.availability_status}
                  onChange={(e) => setMemberFormData({ ...memberFormData, availability_status: parseFloat(e.target.value) })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Performance Score (0.0 - 1.0):</label>
                <input
                  type="number"
                  min="0"
                  max="1"
                  step="0.01"
                  value={memberFormData.performance_score}
                  onChange={(e) => setMemberFormData({ ...memberFormData, performance_score: parseFloat(e.target.value) })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Current Task Count:</label>
                <input
                  type="number"
                  min="0"
                  value={memberFormData.current_task_count}
                  onChange={(e) => setMemberFormData({ ...memberFormData, current_task_count: parseInt(e.target.value) })}
                  required
                />
              </div>
              <div className="form-actions">
                <button type="submit" className="btn-primary">Save</button>
                <button type="button" onClick={resetMemberForm} className="btn-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {loading ? (
        <p>Loading...</p>
      ) : (
        <div className="members-table">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Skills</th>
                <th>Availability</th>
                <th>Performance</th>
                <th>Tasks</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {members.length === 0 ? (
                <tr>
                  <td colSpan="6">No members found</td>
                </tr>
              ) : (
                members.map(member => (
                  <tr key={member.id}>
                    <td>{member.name}</td>
                    <td>
                      {member.skills ? (
                        typeof member.skills === 'string' && member.skills.startsWith('[')
                          ? JSON.parse(member.skills).join(', ')
                          : member.skills
                      ) : 'N/A'}
                    </td>
                    <td>{(member.availability_status * 100).toFixed(0)}%</td>
                    <td>{(member.performance_score * 100).toFixed(0)}%</td>
                    <td>{member.current_task_count}</td>
                    <td>
                      <button onClick={() => handleEditMember(member)} className="btn-small">Edit</button>
                      <button onClick={() => handleDeleteMember(member.id)} className="btn-small btn-danger">Delete</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default TeamManagement;

