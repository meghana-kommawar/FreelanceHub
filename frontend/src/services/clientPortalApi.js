import axios from "axios";
import { installWorkspaceRefresh } from "./workspaceRefresh.js";

const apiBaseUrl = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

const clientPortalApi = axios.create({
  baseURL: `${apiBaseUrl}/clients`,
  withCredentials: true,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json"
  }
});

installWorkspaceRefresh(clientPortalApi);

export default clientPortalApi;
