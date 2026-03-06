/**
 * Centralized Axios API client with JWT auth interceptor.
 */
import axios from "axios";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000/api/v1";

const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("bidwise_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 globally – redirect to login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("bidwise_token");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export default api;

// ─── Auth ────────────────────────────────────────────────────────────────────
export const authAPI = {
  register: (data) => api.post("/auth/register", data),
  login: (data) => api.post("/auth/login", data),
  getMe: () => api.get("/auth/me"),
  updateProfile: (data) => api.patch("/auth/me", data),
};

// ─── Projects ────────────────────────────────────────────────────────────────
export const projectsAPI = {
  list: () => api.get("/projects"),
  get: (id) => api.get(`/projects/${id}`),
  create: (data) => api.post("/projects", data),
  update: (id, data) => api.patch(`/projects/${id}`, data),
  delete: (id) => api.delete(`/projects/${id}`),
  duplicate: (id) => api.post(`/projects/${id}/duplicate`),
  uploadBlueprint: (id, file, onProgress) => {
    const form = new FormData();
    form.append("file", file);
    return api.post(`/projects/${id}/upload`, form, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (e) => {
        if (onProgress) onProgress(Math.round((e.loaded * 100) / e.total));
      },
    });
  },
  runTakeoff: (id) => api.post(`/projects/${id}/takeoff`),
  updateItem: (projectId, itemId, data) =>
    api.patch(`/projects/${projectId}/items/${itemId}`, data),
  generateEstimate: (id, data) => api.post(`/projects/${id}/estimate`, data),
  generateProposal: (id) =>
    api.post(`/projects/${id}/proposal`, {}, { responseType: "blob" }),
};

// ─── Subscriptions ────────────────────────────────────────────────────────────
export const subscriptionAPI = {
  checkout: (tier) => api.post(`/subscriptions/checkout/${tier}`),
  portal: () => api.post("/subscriptions/portal"),
};
