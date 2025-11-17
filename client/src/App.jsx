import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import './App.css';
import Overview from './components/Overview';
import TeamManagement from './components/TeamManagement';
import TaskManagement from './components/TaskManagement';
import AdminPanel from './components/AdminPanel';
import Navigation from './components/Navigation';

function App() {
  const [selectedGarden, setSelectedGarden] = useState(null);
  const [selectedTeam, setSelectedTeam] = useState(null);

  return (
    <Router>
      <div className="app">
        <Navigation 
          selectedGarden={selectedGarden}
          selectedTeam={selectedTeam}
          onGardenChange={setSelectedGarden}
          onTeamChange={setSelectedTeam}
        />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Navigate to="/overview" replace />} />
            <Route 
              path="/overview" 
              element={
                <Overview 
                  selectedGarden={selectedGarden}
                  selectedTeam={selectedTeam}
                />
              } 
            />
            <Route 
              path="/teams" 
              element={
                <TeamManagement 
                  selectedGarden={selectedGarden}
                  selectedTeam={selectedTeam}
                />
              } 
            />
            <Route 
              path="/tasks" 
              element={
                <TaskManagement 
                  selectedGarden={selectedGarden}
                  selectedTeam={selectedTeam}
                />
              } 
            />
            <Route path="/admin" element={<AdminPanel />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
