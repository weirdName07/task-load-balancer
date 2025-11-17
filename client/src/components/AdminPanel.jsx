import { useState, useEffect } from 'react';
import { getAlgorithmConfig, updateConfig, getSystemStats } from '../api';

function AdminPanel() {
  const [config, setConfig] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [editingKey, setEditingKey] = useState(null);
  const [editValue, setEditValue] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [configRes, statsRes] = await Promise.all([
        getAlgorithmConfig(),
        getSystemStats()
      ]);
      setConfig(configRes.data);
      setStats(statsRes.data);
    } catch (error) {
      console.error('Failed to load admin data:', error);
      alert('Failed to load admin data');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (key, currentValue) => {
    setEditingKey(key);
    setEditValue(currentValue);
  };

  const handleSave = async (key) => {
    try {
      await updateConfig(key, editValue);
      await loadData();
      setEditingKey(null);
      setEditValue('');
    } catch (error) {
      console.error('Failed to update config:', error);
      alert('Failed to update configuration');
    }
  };

  const handleCancel = () => {
    setEditingKey(null);
    setEditValue('');
  };

  if (loading) {
    return <div className="admin-panel">Loading...</div>;
  }

  return (
    <div className="admin-panel">
      <h2>Admin Panel</h2>

      <div className="admin-section">
        <h3>Algorithm Configuration</h3>
        <p className="section-description">
          Configure the weights and parameters for the skill-matched task distribution algorithm.
        </p>
        <div className="config-table">
          <table>
            <thead>
              <tr>
                <th>Parameter</th>
                <th>Value</th>
                <th>Description</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {config.map(item => (
                <tr key={item.key}>
                  <td><code>{item.key}</code></td>
                  <td>
                    {editingKey === item.key ? (
                      <input
                        type="text"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        className="config-input"
                      />
                    ) : (
                      <strong>{item.value}</strong>
                    )}
                  </td>
                  <td>
                    {item.key === 'w1_availability' && 'Weight for availability status (0-1)'}
                    {item.key === 'w2_performance' && 'Weight for performance score (0-1)'}
                    {item.key === 'w3_current_tasks' && 'Weight penalty for current tasks (0-1)'}
                    {item.key === 'min_skill_match_factor' && 'Minimum skill match factor to qualify (0-1)'}
                    {item.key === 'skill_match_method' && 'Method: fraction, binary, or weighted'}
                  </td>
                  <td>
                    {editingKey === item.key ? (
                      <>
                        <button onClick={() => handleSave(item.key)} className="btn-small btn-primary">
                          Save
                        </button>
                        <button onClick={handleCancel} className="btn-small btn-secondary">
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button 
                        onClick={() => handleEdit(item.key, item.value)} 
                        className="btn-small"
                      >
                        Edit
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {stats && (
        <div className="admin-section">
          <h3>System Statistics</h3>
          <div className="stats-grid">
            <div className="stat-card">
              <h4>Gardens</h4>
              <div className="stat-value">{stats.total_gardens}</div>
            </div>
            <div className="stat-card">
              <h4>Teams</h4>
              <div className="stat-value">{stats.total_teams}</div>
            </div>
            <div className="stat-card">
              <h4>Members</h4>
              <div className="stat-value">{stats.total_members}</div>
            </div>
            <div className="stat-card">
              <h4>Average Workload</h4>
              <div className="stat-value">{stats.average_workload ? stats.average_workload.toFixed(2) : 'N/A'}</div>
            </div>
          </div>

          {stats.tasks && (
            <div className="task-stats">
              <h4>Task Statistics</h4>
              <div className="stats-grid">
                <div className="stat-item">
                  <span>Total:</span>
                  <strong>{stats.tasks.total}</strong>
                </div>
                <div className="stat-item">
                  <span>Created:</span>
                  <strong>{stats.tasks.created}</strong>
                </div>
                <div className="stat-item">
                  <span>In Progress:</span>
                  <strong>{stats.tasks.in_progress}</strong>
                </div>
                <div className="stat-item">
                  <span>Completed:</span>
                  <strong>{stats.tasks.completed}</strong>
                </div>
                <div className="stat-item">
                  <span>Reassigned:</span>
                  <strong>{stats.tasks.reassigned}</strong>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default AdminPanel;

