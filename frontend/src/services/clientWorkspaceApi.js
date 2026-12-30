import axios from "axios";

const apiBaseUrl = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

const clientWorkspaceApi = axios.create({
  baseURL: `${apiBaseUrl}/clients/workspace`,
  withCredentials: true,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json"
  }
});

export default clientWorkspaceApi;
