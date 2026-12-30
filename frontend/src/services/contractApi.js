import axios from "axios";
import { installWorkspaceRefresh } from "./workspaceRefresh.js";

const apiBaseUrl = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

export function createContractApi(role) {
  const api = axios.create({
    baseURL: `${apiBaseUrl}/${role === "client" ? "clients" : "freelancers"}/contracts`,
    withCredentials: true,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json"
    }
  });
  installWorkspaceRefresh(api);
  return api;
}
