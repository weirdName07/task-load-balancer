import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { getSystemStats, getGardenAnalytics, getWorkloadAnalytics, getPerformanceMetrics, getTaskHistory, getGarden } from '../api';
import api from '../api';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

function Overview({ selectedGarden, selectedTeam }) {
  // Dashboard states
  const [stats, setStats] = useState(null);
  const [gardenStats, setGardenStats] = useState(null);
  const [gardenInfo, setGardenInfo] = useState(null);
  const [workload, setWorkload] = useState(null);
  
  // Analytics states
  const [gardenOverview, setGardenOverview] = useState(null);
  const [performance, setPerformance] = useState(null);
  const [history, setHistory] = useState(null);
  
  const [loading, setLoading] = useState(true);

  // Load system stats on mount
  useEffect(() => {
    loadStats();
    loadAllGardensOverview();  // Load system-wide analytics on mount
  }, []);

  // Load garden data
  useEffect(() => {
    if (selectedGarden) {
      loadGardenData();
      loadGardenOverview();
    } else {
      setGardenStats(null);
      setGardenInfo(null);
      setWorkload(null);
      // Don't clear gardenOverview - keep system-wide view when deselected
    }
  }, [selectedGarden]);

  // Load team data
  useEffect(() => {
    if (selectedTeam) {
      loadTeamData();
    } else {
      setWorkload(null);
      setPerformance(null);
      setHistory(null);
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

  const loadGardenOverview = async () => {
    setLoading(true);
    try {
      const response = await api.get(`/api/gardens/${selectedGarden}/analytics`);
      setGardenOverview(response.data);
    } catch (error) {
      console.error('Failed to load garden overview:', error);
      setGardenOverview(null);
    } finally {
      setLoading(false);
    }
  };

  const loadAllGardensOverview = async () => {
    setLoading(true);
    try {
      const response = await api.get('/api/gardens/overview/all/analytics');
      setGardenOverview(response.data);
    } catch (error) {
      console.error('Failed to load gardens overview:', error);
      setGardenOverview(null);
    } finally {
      setLoading(false);
    }
  };

  const loadTeamData = async () => {
    try {
      const [workloadRes, perfRes, historyRes] = await Promise.all([
        getWorkloadAnalytics(selectedTeam),
        getPerformanceMetrics(selectedTeam),
        getTaskHistory(selectedTeam, 20)
      ]);
      setWorkload(workloadRes.data);
      setPerformance(perfRes.data);
      setHistory(historyRes.data);
    } catch (error) {
      console.error('Failed to load team data:', error);
    }
  };

  // Prepare data for garden-level pie chart
  const getGardenStatusPieData = () => {
    if (!gardenOverview || !gardenOverview.status_distribution) return [];
    return Object.entries(gardenOverview.status_distribution).map(([status, count]) => ({
      name: status,
      value: count
    })).filter(item => item.value > 0);
  };

  // Prepare data for team/garden workload bar chart
  const getWorkloadData = () => {
    if (!gardenOverview) return [];
    if (gardenOverview.teams) {
      // Single garden view - team breakdown
      return gardenOverview.teams.map(team => ({
        name: team.name,
        tasks: Number(team.total_tasks) || 0,
        completed: Number(team.completed_tasks) || 0,
        inProgress: Number(team.in_progress_tasks) || 0
      }));
    }
    if (gardenOverview.gardens) {
      // All gardens view - garden breakdown
      return gardenOverview.gardens.map(garden => ({
        name: garden.name,
        tasks: Number(garden.total_tasks) || 0,
        completed: Number(garden.completed_tasks) || 0,
        inProgress: Number(garden.in_progress_tasks) || 0
      }));
    }
    return [];
  };

  const workloadData = workload?.member_workloads?.map(m => ({
    name: m.member_name,
    tasks: m.current_task_count
  })) || [];

  const performanceData = performance?.members?.map(m => ({
    name: m.member_name,
    performance: (m.performance_score * 100).toFixed(1),
    completed: m.completed_tasks
  })) || [];

  const statusData = history?.tasks?.reduce((acc, task) => {
    acc[task.status] = (acc[task.status] || 0) + 1;
    return acc;
  }, {}) || {};

  const pieData = Object.entries(statusData).map(([name, value]) => ({ name, value }));

  if (loading && !stats) {
    return <div className="overview">Loading...</div>;
  }

  // Show garden overview (when no team selected)
  if (selectedGarden && !selectedTeam && gardenOverview) {
    const isGardenView = selectedGarden && gardenOverview && gardenOverview.teams;
    const isAllGardensView = !selectedGarden && gardenOverview && gardenOverview.gardens;

    return (
      <div className="overview">
        <h2>Overview - {isGardenView ? gardenOverview.garden_name : 'All Gardens Overview'}</h2>
        {loading ? (
          <p>Loading overview...</p>
        ) : gardenOverview ? (
          <div>
            {/* Garden Stats */}
            {gardenStats && (
              <div className="stats-section">
                <h3>Garden Statistics</h3>
                <div className="stats-grid">
                  <div className="stat-card">
                    <h4>Total Teams</h4>
                    <div className="stat-value">{gardenStats.total_teams || 0}</div>
                  </div>
                  <div className="stat-card">
                    <h4>Total Members</h4>
                    <div className="stat-value">{gardenStats.total_members || 0}</div>
                  </div>
                  <div className="stat-card">
                    <h4>Average Workload</h4>
                    <div className="stat-value">{gardenStats.average_workload ? gardenStats.average_workload.toFixed(2) : 'N/A'}</div>
                  </div>
                  <div className="stat-card">
                    <h4>Average Availability</h4>
                    <div className="stat-value">{gardenStats.average_availability ? (gardenStats.average_availability * 100).toFixed(0) : 'N/A'}%</div>
                  </div>
                </div>
              </div>
            )}

            {/* Workload Bar Chart */}
            {getWorkloadData().length > 0 && (
              <div className="analytics-section">
                <h3>{isGardenView ? 'Current Tasks by Team' : 'Current Tasks by Garden'}</h3>
                <ResponsiveContainer width="100%" height={400}>
                  <BarChart data={getWorkloadData()} margin={{ bottom: 80 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" angle={-45} textAnchor="end" height={100} />
                    <YAxis />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '12px' }} layout="vertical" align="right" verticalAlign="middle" />
                    <Bar dataKey="tasks" fill="#8884d8" name="Total Tasks" />
                    <Bar dataKey="completed" fill="#00C49F" name="Completed" />
                    <Bar dataKey="inProgress" fill="#FFBB28" name="In Progress" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Teams/Gardens Breakdown Table */}
            {isGardenView && gardenOverview.teams && gardenOverview.teams.length > 0 && (
              <div className="analytics-section">
                <h3>Teams Breakdown</h3>
                <div className="history-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Team Name</th>
                        <th>Total Tasks</th>
                        <th>Completed</th>
                        <th>In Progress</th>
                        <th>Members</th>
                      </tr>
                    </thead>
                    <tbody>
                      {gardenOverview.teams.map(team => (
                        <tr key={team.id}>
                          <td>{team.name}</td>
                          <td>{team.total_tasks || 0}</td>
                          <td>{team.completed_tasks || 0}</td>
                          <td>{team.in_progress_tasks || 0}</td>
                          <td>{team.member_count || 0}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {isAllGardensView && gardenOverview.gardens && gardenOverview.gardens.length > 0 && (
              <div className="analytics-section">
                <h3>Gardens Breakdown</h3>
                <div className="history-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Garden Name</th>
                        <th>Teams</th>
                        <th>Total Tasks</th>
                        <th>Completed</th>
                        <th>In Progress</th>
                        <th>Members</th>
                      </tr>
                    </thead>
                    <tbody>
                      {gardenOverview.gardens.map(garden => (
                        <tr key={garden.id}>
                          <td>{garden.name}</td>
                          <td>{garden.team_count || 0}</td>
                          <td>{garden.total_tasks || 0}</td>
                          <td>{garden.completed_tasks || 0}</td>
                          <td>{garden.in_progress_tasks || 0}</td>
                          <td>{garden.member_count || 0}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Recent Tasks */}
            {gardenOverview.recent_tasks && gardenOverview.recent_tasks.length > 0 && (
              <div className="analytics-section">
                <h3>Recent Task History</h3>
                <div className="history-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Title</th>
                        <th>Priority</th>
                        <th>Status</th>
                        {isAllGardensView && <th>Garden</th>}
                        {isGardenView && <th>Team</th>}
                        <th>Assigned To</th>
                        <th>Created</th>
                      </tr>
                    </thead>
                    <tbody>
                      {gardenOverview.recent_tasks.slice(0, 15).map(task => (
                        <tr key={task.id}>
                          <td>{task.title}</td>
                          <td>{task.priority}</td>
                          <td>{task.status}</td>
                          {isAllGardensView && <td>{task.garden_name || 'N/A'}</td>}
                          {isGardenView && <td>{task.team_name || 'N/A'}</td>}
                          <td>{task.member_name || 'Unassigned'}</td>
                          <td>{new Date(task.created_at).toLocaleDateString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : (
          <p>No data available.</p>
        )}
      </div>
    );
  }

  // Show team analytics (when team is selected)
  if (selectedTeam) {
    return (
      <div className="overview">
        <h2>Overview - Team Analytics</h2>

        {workload && (
          <div className="analytics-section">
            <h3>Workload Distribution: {workload.team_name}</h3>
            <ResponsiveContainer width="100%" height={400}>
              <BarChart data={workloadData} margin={{ bottom: 80 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" angle={-45} textAnchor="end" height={100} />
                <YAxis />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} layout="vertical" align="right" verticalAlign="middle" />
                <Bar dataKey="tasks" fill="#8884d8" name="Current Tasks" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {performance && performance.members && (
          <div className="analytics-section">
            <h3>Performance Metrics: {performance.team_name}</h3>
            <ResponsiveContainer width="100%" height={400}>
              <BarChart data={performanceData} margin={{ bottom: 80 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" angle={-45} textAnchor="end" height={100} />
                <YAxis />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} layout="vertical" align="right" verticalAlign="middle" />
                <Bar dataKey="performance" fill="#00C49F" name="Performance Score (%)" />
                <Bar dataKey="completed" fill="#FFBB28" name="Completed Tasks" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {pieData.length > 0 && (
          <div className="analytics-section">
            <h3>Task Status Distribution</h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}

        {history && history.tasks && history.tasks.length > 0 && (
          <div className="analytics-section">
            <h3>Recent Task History</h3>
            <div className="history-table">
              <table>
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Assigned To</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {history.tasks.slice(0, 10).map(task => (
                    <tr key={task.id}>
                      <td>{task.title}</td>
                      <td>{task.priority}</td>
                      <td>{task.status}</td>
                      <td>{task.member_name || 'Unassigned'}</td>
                      <td>{new Date(task.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  }

    // Show system overview when nothing selected (but with system-wide analytics)
  if (!selectedGarden && !selectedTeam) {
    return (
      <div className="overview">
        <h2>System Overview</h2>
        
        {stats && (
          <div className="stats-section">
            <h3>System Statistics</h3>
            <div className="stats-grid">
              <div className="stat-card">
                <h4>Total Gardens</h4>
                <div className="stat-value">{stats.total_gardens || 0}</div>
              </div>
              <div className="stat-card">
                <h4>Total Teams</h4>
                <div className="stat-value">{stats.total_teams || 0}</div>
              </div>
              <div className="stat-card">
                <h4>Total Members</h4>
                <div className="stat-value">{stats.total_members || 0}</div>
              </div>
              <div className="stat-card">
                <h4>Total Tasks</h4>
                <div className="stat-value">{stats.tasks?.total || stats.total_tasks || 0}</div>
              </div>
            </div>
          </div>
        )}

        {/* System-wide analytics graphs */}
        {gardenOverview && (
          <div>
            {/* Workload Bar Chart */}
            {getWorkloadData().length > 0 && (
              <div className="analytics-section">
                <h3>Current Tasks by Garden</h3>
                <ResponsiveContainer width="100%" height={400}>
                  <BarChart data={getWorkloadData()} margin={{ bottom: 80 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" angle={-45} textAnchor="end" height={100} />
                    <YAxis />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '12px' }} layout="vertical" align="right" verticalAlign="middle" />
                    <Bar dataKey="tasks" fill="#8884d8" name="Total Tasks" />
                    <Bar dataKey="completed" fill="#00C49F" name="Completed" />
                    <Bar dataKey="inProgress" fill="#FFBB28" name="In Progress" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Gardens Breakdown Table */}
            {gardenOverview.gardens && gardenOverview.gardens.length > 0 && (
              <div className="analytics-section">
                <h3>Gardens Breakdown</h3>
                <div className="history-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Garden Name</th>
                        <th>Teams</th>
                        <th>Total Tasks</th>
                        <th>Completed</th>
                        <th>In Progress</th>
                        <th>Members</th>
                      </tr>
                    </thead>
                    <tbody>
                      {gardenOverview.gardens.map(garden => (
                        <tr key={garden.id}>
                          <td>{garden.name}</td>
                          <td>{garden.team_count || 0}</td>
                          <td>{garden.total_tasks || 0}</td>
                          <td>{garden.completed_tasks || 0}</td>
                          <td>{garden.in_progress_tasks || 0}</td>
                          <td>{garden.member_count || 0}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Recent Tasks */}
            {gardenOverview.recent_tasks && gardenOverview.recent_tasks.length > 0 && (
              <div className="analytics-section">
                <h3>Recent Task History</h3>
                <div className="history-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Title</th>
                        <th>Priority</th>
                        <th>Status</th>
                        <th>Garden</th>
                        <th>Assigned To</th>
                        <th>Created</th>
                      </tr>
                    </thead>
                    <tbody>
                      {gardenOverview.recent_tasks.slice(0, 15).map(task => (
                        <tr key={task.id}>
                          <td>{task.title}</td>
                          <td>{task.priority}</td>
                          <td>{task.status}</td>
                          <td>{task.garden_name || 'N/A'}</td>
                          <td>{task.member_name || 'Unassigned'}</td>
                          <td>{new Date(task.created_at).toLocaleDateString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }
}

export default Overview;
