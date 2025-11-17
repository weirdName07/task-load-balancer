import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { getWorkloadAnalytics, getFairnessMetrics, getPerformanceMetrics, getTaskHistory } from '../api';
import api from '../api';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

function Analytics({ selectedGarden, selectedTeam }) {
  const [workload, setWorkload] = useState(null);
  const [fairness, setFairness] = useState(null);
  const [performance, setPerformance] = useState(null);
  const [history, setHistory] = useState(null);
  const [gardenOverview, setGardenOverview] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (selectedTeam) {
      loadAnalytics();
    } else {
      setWorkload(null);
      setFairness(null);
      setPerformance(null);
      setHistory(null);
      if (selectedGarden) {
        loadGardenOverview();
      } else {
        loadAllGardensOverview();
      }
    }
  }, [selectedTeam, selectedGarden]);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const [workloadRes, fairnessRes, perfRes, historyRes] = await Promise.all([
        getWorkloadAnalytics(selectedTeam),
        getFairnessMetrics(selectedTeam),
        getPerformanceMetrics(selectedTeam),
        getTaskHistory(selectedTeam, 20)
      ]);
      setWorkload(workloadRes.data);
      setFairness(fairnessRes.data);
      setPerformance(perfRes.data);
      setHistory(historyRes.data);
    } catch (error) {
      console.error('Failed to load analytics:', error);
      alert('Failed to load analytics');
    } finally {
      setLoading(false);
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
        tasks: team.total_tasks || 0,
        completed: team.completed_tasks || 0,
        inProgress: team.in_progress_tasks || 0
      }));
    }
    if (gardenOverview.gardens) {
      // All gardens view - garden breakdown
      return gardenOverview.gardens.map(garden => ({
        name: garden.name,
        tasks: garden.total_tasks || 0,
        completed: garden.completed_tasks || 0,
        inProgress: garden.in_progress_tasks || 0
      }));
    }
    return [];
  };

  if (!selectedTeam) {
    const gardenStatusData = getGardenStatusPieData();
    const workloadData = getWorkloadData();
    const isGardenView = selectedGarden && gardenOverview && gardenOverview.teams;
    const isAllGardensView = !selectedGarden && gardenOverview && gardenOverview.gardens;

    return (
      <div className="analytics">
        <h2>Analytics - {isGardenView ? gardenOverview.garden_name : 'All Gardens Overview'}</h2>
        {loading ? (
          <p>Loading overview...</p>
        ) : gardenOverview ? (
          <div>
            {workloadData.length > 0 && (
              <div className="analytics-section">
                <h3>{isGardenView ? 'Current Tasks by Team' : 'Current Tasks by Garden'}</h3>
                <ResponsiveContainer width="100%" height={400}>
                  <BarChart data={workloadData} margin={{ bottom: 80 }}>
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
          <p>No data available. {selectedGarden ? 'Select a team to view team analytics' : 'Select a garden or team'} to view detailed analytics.</p>
        )}
      </div>
    );
  }

  if (loading) {
    return <div className="analytics">Loading analytics...</div>;
  }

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

  return (
    <div className="analytics">
      <h2>Analytics Dashboard</h2>
      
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

      {fairness && (
        <div className="analytics-section">
          <h3>Fairness Metrics: {fairness.team_name}</h3>
          <div className="fairness-details">
            <div className="metric-card">
              <h4>Fairness Score</h4>
              <div className={`metric-value ${fairness.fairness_score >= 0.7 ? 'good' : 'warning'}`}>
                {fairness.fairness_score ? (fairness.fairness_score * 100).toFixed(1) : 'N/A'}%
              </div>
            </div>
            <div className="metric-card">
              <h4>Workload Variance</h4>
              <div className="metric-value">{fairness.workload_variance ? fairness.workload_variance.toFixed(2) : 'N/A'}</div>
            </div>
            <div className="metric-card">
              <h4>Standard Deviation</h4>
              <div className="metric-value">{fairness.workload_std_dev ? fairness.workload_std_dev.toFixed(2) : 'N/A'}</div>
            </div>
            <div className="metric-card">
              <h4>Gini Coefficient</h4>
              <div className="metric-value">{fairness.gini_coefficient ? fairness.gini_coefficient.toFixed(3) : 'N/A'}</div>
            </div>
          </div>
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

export default Analytics;

