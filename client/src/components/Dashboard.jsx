import { useState, useEffect } from 'react';
import { getSystemStats, getGardenAnalytics, getWorkloadAnalytics, getGarden } from '../api';

function Dashboard({ selectedGarden, selectedTeam }) {
  const [stats, setStats] = useState(null);
  const [gardenStats, setGardenStats] = useState(null);
  const [gardenInfo, setGardenInfo] = useState(null);
  const [workload, setWorkload] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  useEffect(() => {
    if (selectedGarden) {
      loadGardenData();
    } else {
      setGardenStats(null);
      setGardenInfo(null);
      setWorkload(null);
    }
  }, [selectedGarden]);

  useEffect(() => {
    if (selectedTeam) {
      loadTeamData();
    } else {
      setWorkload(null);
    }
  }, [selectedTeam]);

  const loadStats = async () => {
    try {
      const response = await getSystemStats();
      setStats(response.data);
    } catch (error) {
      console.error('Failed to load stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadGardenData = async () => {
    try {
      const [gardenRes, gardenInfoRes] = await Promise.all([
        getGardenAnalytics(selectedGarden),
        getGarden(selectedGarden)
      ]);
      setGardenStats(gardenRes.data);
      setGardenInfo(gardenInfoRes.data);
    } catch (error) {
      console.error('Failed to load garden data:', error);
    }
  };

  const loadTeamData = async () => {
    try {
      const workloadRes = await getWorkloadAnalytics(selectedTeam);
      setWorkload(workloadRes.data);
    } catch (error) {
      console.error('Failed to load team data:', error);
    }
  };

  if (loading) {
    return <div className="dashboard">Loading...</div>;
  }

  return (
    <div className="dashboard">
      <h2>Dashboard</h2>
      
      {selectedGarden && !selectedTeam && gardenStats && (
        <div className="garden-section">
          <h3>Garden Overview: {gardenStats.garden_name}</h3>
          <div className="stats-grid">
            <div className="stat-card">
              <h4>Garden Statistics</h4>
              <div className="stat-item">
                <span>Total Teams:</span>
                <strong>{gardenStats.total_teams}</strong>
              </div>
              <div className="stat-item">
                <span>Total Members:</span>
                <strong>{gardenStats.total_members}</strong>
              </div>
              <div className="stat-item">
                <span>Average Workload:</span>
                <strong>{gardenStats.average_workload ? gardenStats.average_workload.toFixed(2) : 'N/A'}</strong>
              </div>
              <div className="stat-item">
                <span>Average Availability:</span>
                <strong>{gardenStats.average_availability ? (gardenStats.average_availability * 100).toFixed(0) : 'N/A'}%</strong>
              </div>
              <div className="stat-item">
                <span>Average Performance:</span>
                <strong>{gardenStats.average_performance ? (gardenStats.average_performance * 100).toFixed(0) : 'N/A'}%</strong>
              </div>
            </div>

            {gardenStats.tasks && (
              <div className="stat-card">
                <h4>Tasks</h4>
                <div className="stat-item">
                  <span>Total:</span>
                  <strong>{gardenStats.tasks.total}</strong>
                </div>
                <div className="stat-item">
                  <span>Created:</span>
                  <strong>{gardenStats.tasks.created}</strong>
                </div>
                <div className="stat-item">
                  <span>In Progress:</span>
                  <strong>{gardenStats.tasks.in_progress}</strong>
                </div>
                <div className="stat-item">
                  <span>Completed:</span>
                  <strong>{gardenStats.tasks.completed}</strong>
                </div>
              </div>
            )}
          </div>

          {gardenStats.teams && gardenStats.teams.length > 0 && (
            <div className="teams-summary">
              <h4>Teams Summary</h4>
              <table>
                <thead>
                  <tr>
                    <th>Team Name</th>
                    <th>Members</th>
                    <th>Total Tasks</th>
                    <th>Avg Workload</th>
                  </tr>
                </thead>
                <tbody>
                  {gardenStats.teams.map(team => (
                    <tr key={team.team_id}>
                      <td>{team.team_name}</td>
                      <td>{team.member_count}</td>
                      <td>{team.total_tasks}</td>
                      <td>{team.avg_workload ? team.avg_workload.toFixed(2) : 'N/A'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {stats && (
        <div className="stats-grid">
          <div className="stat-card">
            <h3>System Overview</h3>
            <div className="stat-item">
              <span>Gardens:</span>
              <strong>{stats.total_gardens || 0}</strong>
            </div>
            <div className="stat-item">
              <span>Teams:</span>
              <strong>{stats.total_teams || 0}</strong>
            </div>
            <div className="stat-item">
              <span>Members:</span>
              <strong>{stats.total_members || 0}</strong>
            </div>
            <div className="stat-item">
              <span>Avg Workload:</span>
              <strong>{stats.average_workload ? stats.average_workload.toFixed(2) : '0.00'}</strong>
            </div>
          </div>

          {stats.tasks && (
            <div className="stat-card">
              <h3>Tasks</h3>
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
            </div>
          )}
        </div>
      )}

      {selectedGarden && selectedTeam && workload && (
        <div className="team-section">
          <h3>Team Workload: {workload.team_name}</h3>
          <div className="workload-info">
            <p>Total Members: {workload.total_members}</p>
            <p>Total Tasks: {workload.total_tasks}</p>
            <p>Average Workload: {workload.average_workload ? workload.average_workload.toFixed(2) : 'N/A'} tasks per member</p>
          </div>
          
          {workload.member_workloads && workload.member_workloads.length > 0 && (
            <div className="member-workloads">
              <h4>Member Workloads</h4>
              <table>
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Current Tasks</th>
                    <th>Availability</th>
                    <th>Performance</th>
                  </tr>
                </thead>
                <tbody>
                  {workload.member_workloads.map(member => (
                    <tr key={member.member_id}>
                      <td>{member.member_name}</td>
                      <td>{member.current_task_count}</td>
                      <td>{member.availability_status ? (member.availability_status * 100).toFixed(0) : 'N/A'}%</td>
                      <td>{member.performance_score ? (member.performance_score * 100).toFixed(0) : 'N/A'}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

    </div>
  );
}

export default Dashboard;

