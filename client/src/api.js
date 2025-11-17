/** API client for backend communication */
import axios from 'axios';

// Determine API base URL with intelligent fallback
let API_BASE_URL = import.meta.env.VITE_API_URL;

// If VITE_API_URL is explicitly set to empty string, use relative URLs (for Docker/nginx proxy)
if (API_BASE_URL === '') {
  API_BASE_URL = '';
} else if (!API_BASE_URL) {
  // If VITE_API_URL not set, try to derive from current window location
  // This handles: localhost development, different hosts, etc.
  try {
    if (typeof window !== 'undefined' && window.location) {
      const protocol = window.location.protocol;
      const hostname = window.location.hostname;
      // Use same host as frontend, port 8000 for backend
      API_BASE_URL = `${protocol}//${hostname}:8000`;
    }
  } catch (e) {
    // Last resort fallback
    API_BASE_URL = 'http://localhost:8000';
  }
}

// Log resolved API URL for debugging
console.debug('[api] API_BASE_URL resolved to:', API_BASE_URL);

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add request/response interceptors for comprehensive error logging
api.interceptors.request.use(
  (config) => {
    const method = config.method?.toUpperCase() || 'GET';
    const url = `${config.baseURL}${config.url}`;
    const params = config.params ? `?${new URLSearchParams(config.params).toString()}` : '';
    console.debug(`[api] ${method} ${url}${params}`);
    return config;
  },
  (error) => {
    console.error('[api] Request config error:', error.message);
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => {
    console.debug('[api] Response OK:', response.status, response.data);
    return response;
  },
  (error) => {
    if (!error.response) {
      // Network error or request never reached server
      console.error('[api] Network/CORS Error:', {
        message: error.message,
        code: error.code,
        config: error.config?.url,
      });
    } else {
      // Got a response but with error status
      console.error('[api] HTTP Error:', {
        status: error.response.status,
        data: error.response.data,
        url: error.response.config?.url,
      });
    }
    return Promise.reject(error);
  }
);

// Gardens
export const getGardens = () => api.get('/api/gardens/');
export const getGarden = (id) => api.get(`/api/gardens/${id}`);

// Teams
export const getTeams = (gardenId = null) => {
  const params = gardenId ? { garden_id: gardenId } : {};
  return api.get('/api/teams/', { params });
};
export const getTeam = (id) => api.get(`/api/teams/${id}`);
export const createTeam = (data) => api.post('/api/teams/', data);
export const updateTeam = (id, data) => api.put(`/api/teams/${id}`, data);
export const deleteTeam = (id) => api.delete(`/api/teams/${id}`);

// Members
export const getMembers = (teamId = null) => {
  const params = teamId ? { team_id: teamId } : {};
  return api.get('/api/members/', { params });
};
export const getMember = (id) => api.get(`/api/members/${id}`);
export const createMember = (data) => api.post('/api/members/', data);
export const updateMember = (id, data) => api.put(`/api/members/${id}`, data);
export const deleteMember = (id) => api.delete(`/api/members/${id}`);

// Tasks
export const getTasks = (filters = {}) => api.get('/api/tasks/', { params: { ...filters, include_unassigned: true } });
export const getTask = (id) => api.get(`/api/tasks/${id}`);
export const createTask = (data) => api.post('/api/tasks/', data);
export const updateTask = (id, data) => api.put(`/api/tasks/${id}`, data);
export const assignTask = (id, teamId = null) => {
  const params = teamId ? { team_id: teamId } : {};
  return api.post(`/api/tasks/${id}/assign`, null, { params });
};
export const reassignTask = (id, teamId = null, options = {}) => {
  const params = { ...options };
  if (teamId) params.team_id = teamId;
  // Debug log to show exactly which URL and params are being used for reassign
  const url = `${API_BASE_URL}/api/tasks/${id}/reassign`;
  console.debug('[api] reassignTask:', { url, params });
  return api.put(`/api/tasks/${id}/reassign`, null, { params });
};
export const completeTask = (id, completionTime = null, qualityScore = null) => {
  const params = {};
  if (completionTime !== null) params.completion_time_hours = completionTime;
  if (qualityScore !== null) params.quality_score = qualityScore;
  return api.post(`/api/tasks/${id}/complete`, null, { params });
};
export const deleteTask = (id) => api.delete(`/api/tasks/${id}`);

// Analytics
export const getGardenAnalytics = (gardenId) => api.get(`/api/analytics/garden/${gardenId}`);
export const getWorkloadAnalytics = (teamId) => api.get(`/api/analytics/workload/${teamId}`);
export const getFairnessMetrics = (teamId) => api.get(`/api/analytics/fairness/${teamId}`);
export const getPerformanceMetrics = (teamId) => api.get(`/api/analytics/performance/${teamId}`);
export const getTaskHistory = (teamId, limit = 50) => 
  api.get(`/api/analytics/history/${teamId}`, { params: { limit } });

// Admin
export const getAlgorithmConfig = () => api.get('/api/admin/config');
export const updateConfig = (key, value) => api.put(`/api/admin/config/${key}`, null, {
  params: { value }
});
export const getSystemStats = () => api.get('/api/admin/stats');

export default api;

