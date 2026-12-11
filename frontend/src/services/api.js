import axios from "axios";

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL, timeout: 20000 });

api.interceptors.request.use(config => {
    const token = localStorage.getItem("token");
    if (token && config.url !== "/auth/login") config.headers.Authorization = `Bearer ${token}`;
    return config;
});

api.interceptors.response.use(response => response, error => {
    const token = localStorage.getItem("token");
    if (error.response?.status === 401 && token &&
        error.config?.headers?.Authorization === `Bearer ${token}`) {
        window.dispatchEvent(new Event("session-expired"));
    }
    return Promise.reject(error);
});

export const errorMessage = (error, fallback) => error.response?.data?.message || fallback;
export const photoUrl = (tenancyId, filename) =>
    `/inspections/${tenancyId}/photo/${encodeURIComponent(filename)}`;

export default api;
