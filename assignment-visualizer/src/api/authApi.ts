import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '',
});

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'Vite proxy /api';

export const setAuthToken = (token: string) => {
  if (token) {
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    localStorage.setItem('debug_token', token);
  } else {
    delete api.defaults.headers.common['Authorization'];
    localStorage.removeItem('debug_token');
  }
};

// Initialize from local storage if available
const savedToken = localStorage.getItem('debug_token');
if (savedToken) {
  setAuthToken(savedToken);
}

export default api;
