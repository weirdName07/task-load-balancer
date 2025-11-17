import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { getGardens, getTeams } from '../api';
 
function Navigation({ selectedGarden, selectedTeam, onGardenChange, onTeamChange }) {
  const location = useLocation();
  const [gardens, setGardens] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
 
  useEffect(() => {
    loadGardens();
  }, []);
 
  useEffect(() => {
    if (selectedGarden) {
      loadTeams(selectedGarden);
    } else {
      setTeams([]);
    }
  }, [selectedGarden]);
 
  const loadGardens = async () => {
    try {
      const response = await getGardens();
      setGardens(response.data);
      // Don't auto-select - let user choose
    } catch (error) {
      console.error('Failed to load gardens:', error);
    } finally {
      setLoading(false);
    }
  };
 
  const loadTeams = async (gardenId) => {
    try {
      const response = await getTeams(gardenId);
      setTeams(response.data);
      // Don't auto-select - let user choose
    } catch (error) {
      console.error('Failed to load teams:', error);
    }
  };
 
  const isActive = (path) => location.pathname === path;
 
  if (loading) {
    return <div className="navigation">Loading...</div>;
  }
 
  return (
    <nav className="navigation">
      <div className="nav-header">
        <h1>Scheduler</h1>
      </div>
      
      <div className="nav-selectors">
        <div className="selector-group">
          <label>Garden:</label>
          <select
            value={selectedGarden || ''}
            onChange={(e) => {
              onGardenChange(parseInt(e.target.value));
              onTeamChange(null);
            }}
          >
            <option value="">Select Garden</option>
            {gardens.map(garden => (
              <option key={garden.id} value={garden.id}>
                {garden.name}
              </option>
            ))}
          </select>
        </div>

        <div className="selector-group">
          <label>Team:</label>
          <select 
            value={selectedTeam || ''} 
            onChange={(e) => {
              const val = e.target.value;
              onTeamChange(val ? parseInt(val) : null);
            }}
            disabled={!selectedGarden}
          >
            <option value="">{selectedGarden ? 'Select Team' : 'Select a garden to view teams'}</option>
            {selectedGarden && teams.map(team => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        </div>
      </div>
 
      <div className="nav-links">
        <Link to="/overview" className={isActive('/overview') ? 'active' : ''}>
          Overview
        </Link>
        <Link to="/teams" className={isActive('/teams') ? 'active' : ''}>
          Team Management
        </Link>
        <Link to="/tasks" className={isActive('/tasks') ? 'active' : ''}>
          Tasks
        </Link>
        <Link to="/admin" className={isActive('/admin') ? 'active' : ''}>
          Admin
        </Link>
      </div>
    </nav>
  );
}
 
export default Navigation;
 
 
 