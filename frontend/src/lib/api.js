import axios from "axios";
import { useMemo } from "react";
import { getSession } from "./me";

export const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export function useApi() {
  return useMemo(() => {
    const inst = axios.create({ baseURL: API, timeout: 120000 });
    inst.interceptors.request.use((cfg) => {
      const s = getSession();
      cfg.headers["X-ClinFlow-Role"] = s?.role || "";
      cfg.headers["X-ClinFlow-Name"] = encodeURIComponent(s?.name || "");
      return cfg;
    });
    return inst;
  }, []);
}

export function errMsg(e) {
  const d = e?.response?.data?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return d.map((x) => x.msg).join("; ");
  if (!e?.response) return "Network unavailable — your work is kept on this device and will sync when back online.";
  return e.message || "Something went wrong";
}

export const fmtTime = (iso) =>
  iso ? new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—";

export const fmtAgo = (iso) => {
  if (!iso) return "—";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  return `${Math.round(m / 60)} h ago`;
};
