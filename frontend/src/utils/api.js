/**
 * Axios instance pre-configured with the backend base URL and auth header injection.
 */
import axios from "axios";

const BASE_URL = process.env.REACT_APP_API_URL || "/api/v1";

const api = axios.create({ baseURL: BASE_URL });

// Attach JWT from localStorage on every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("bw_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Redirect to /login on 401
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("bw_token");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

export default api;
