import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach JWT token on every request automatically
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('klop_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle 401 globally — redirect to login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('klop_token');
      localStorage.removeItem('klop_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;
