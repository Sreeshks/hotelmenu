import axios from "axios";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Tell the backend which restaurant's menu this is (multi-restaurant):
// every public request carries the QR token from the current /menu/<token> page.
api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const match = window.location.pathname.match(/^\/menu\/([^/]+)/);
    if (match && config.headers) {
      config.headers["X-QR-Token"] = decodeURIComponent(match[1]);
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Graceful error logging
    if (process.env.NODE_ENV !== "production") {
      console.error("API Error:", error.response?.data || error.message);
    }
    return Promise.reject(error);
  }
);

export default api;
