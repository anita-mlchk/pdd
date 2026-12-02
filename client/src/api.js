import axios from 'axios';

const configuredUrl = import.meta.env.VITE_API_URL;
const api = axios.create({
  baseURL: configuredUrl === undefined ? 'http://localhost:3000' : configuredUrl,
  timeout: 10000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !String(err.config?.url || '').includes('/auth/login')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

export const login = (email, password) => api.post('/auth/login', { email, password });
export const register = (email, password) => api.post('/auth/register', { email, password });

export const fetchTickets = (search, signal) =>
  api.get('/tickets', { params: search ? { search } : {}, signal });

export const fetchTicket = (id) => api.get(`/tickets/${id}`);
export const fetchTicketManage = (id) => api.get(`/tickets/${id}/manage`);
export const addTicket = (ticket) => api.post('/tickets', ticket);
export const updateTicket = (id, ticket) => api.put(`/tickets/${id}`, ticket);
export const deleteTicket = (id) => api.delete(`/tickets/${id}`);
export const addQuestion = (id, question) => api.post(`/tickets/${id}/questions`, question);
export const updateQuestion = (id, questionId, question) => api.put(`/tickets/${id}/questions/${questionId}`, question);
export const deleteQuestion = (id, questionId) => api.delete(`/tickets/${id}/questions/${questionId}`);
export const submitTicket = (id, payload) => api.post(`/tickets/${id}/submit`, payload);
export const fetchAttempts = (all) => api.get('/attempts', { params: all ? { all: '1' } : {} });

export function getErrorMessage(err) {
  if (err.response) {
    const data = err.response.data;
    const msg = data?.message || data?.error;
    return msg ? `${msg} (код ${err.response.status})` : `Ошибка сервера (код ${err.response.status})`;
  }
  if (err.request) {
    return 'Сервер недоступен. Проверьте, что он запущен.';
  }
  return err.message;
}
