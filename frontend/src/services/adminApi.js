import axios from "axios";
import { installWorkspaceRefresh } from "./workspaceRefresh.js";

const apiBaseUrl = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

const adminApi = axios.create({
  baseURL: `${apiBaseUrl}/admin`,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json"
  }
});

installWorkspaceRefresh(adminApi);

adminApi.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("freelancehub_admin_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default adminApi;
