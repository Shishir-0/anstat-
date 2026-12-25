/**
 * ANSTAT x SCOOPFUL — Centralized Scoop Racer API Client Helper
 *
 * Uses VITE_SCOOP_RACER_API_BASE when configured, or same-origin /api/scoop-racer/*
 * on deployed Hostinger Apache+PHP production (https://anstat.co.in) or Vite dev proxy.
 */

const rawBase = (import.meta.env.VITE_SCOOP_RACER_API_BASE || "").trim().replace(/\/+$/, "");

export const SCOOP_RACER_API_BASE = rawBase ? `${rawBase}/api/scoop-racer` : "/api/scoop-racer";

export function scoopRacerApiUrl(endpoint) {
  const clean = String(endpoint || "").replace(/^\/+/, "");
  return `${SCOOP_RACER_API_BASE}/${clean}`;
}

export class StaticPreviewNoPhpError extends Error {
  constructor() {
    super(
      "PHP backend (/api/scoop-racer/*) is not running in this static preview. Run a local PHP server with VITE_DEV_API_PROXY_TARGET or test on deployed Hostinger."
    );
    this.name = "StaticPreviewNoPhpError";
  }
}

export async function parseScoopRacerResponse(res) {
  const contentType = (res.headers.get("content-type") || "").toLowerCase();
  if (!contentType.includes("application/json")) {
    throw new StaticPreviewNoPhpError();
  }
  const payload = await res.json();
  return { res, payload };
}
