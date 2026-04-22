import axios from 'axios';

// Create axios instance
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor to add JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  getMe: () => api.get('/auth/me')
};

// Upload API
export const uploadAPI = {
  uploadFile: (formData) => api.post('/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  getCollections: () => api.get('/upload/collections'),
  deleteCollection: (collectionName) => api.delete(`/upload/${collectionName}`)
};

// Query API
export const queryAPI = {
  execute: (data) => api.post('/query/execute', data),
  getHistory: (params) => api.get('/query/history', { params }),
  getSuggestions: (collectionName) => api.get(`/query/suggestions/${collectionName}`)
};

// Schema API
export const schemaAPI = {
  getSchema: (collectionName) => api.get(`/schema/${collectionName}`),
  updateSchema: (collectionName, data) => api.put(`/schema/${collectionName}`, data),
  getStats: (collectionName) => api.get(`/schema/${collectionName}/stats`)
};

export default api;
