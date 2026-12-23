const RAW_API_BASE = import.meta.env.VITE_API_BASE_URL || "";
const API_BASE = RAW_API_BASE.replace(/\/api\/?$/, "");
const GUEST_USER_KEY = "krishimitra_guest_user_id";

// Whether the server-side speech-to-text path is enabled. When false (default),
// the UI uses browser speech recognition for the main "Record by voice" button
// instead of the disabled server-STT recorder, so the button actually works.
export const SERVER_STT_ENABLED = import.meta.env.VITE_ENABLE_SERVER_STT === "true";

export function getGuestUserId() {
  if (typeof window === "undefined") return "guest-server-render";
  const existing = window.localStorage?.getItem(GUEST_USER_KEY);
  if (existing) return existing;
  const generated =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? `guest_${crypto.randomUUID()}`
      : `guest_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  window.localStorage?.setItem(GUEST_USER_KEY, generated);
  return generated;
}

function withUserParams(params = {}) {
  return { userId: getGuestUserId(), ...params };
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || "Request failed");
  }
  return response.json();
}

export function processVoiceCommand(payload) {
  return request("/api/voice/process", {
    method: "POST",
    body: JSON.stringify({ userId: getGuestUserId(), ...payload })
  });
}

export function sendFeedback(payload) {
  return request("/api/feedback", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function transcribeAudio(payload) {
  // Returns { success, configured, transcript, language, provider, message }.
  // When server STT is disabled (default), configured=false and the caller
  // should fall back to manual text input.
  return request("/api/voice/transcribe", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function getCalendarEvents(params = {}) {
  const query = new URLSearchParams(
    Object.entries(withUserParams(params)).filter(([, value]) => value !== undefined && value !== null && value !== "")
  ).toString();
  return request(`/api/calendar/events${query ? `?${query}` : ""}`);
}

export function getRecentActivities() {
  // Returns an array of recent activity records (works with MongoDB or the
  // in-memory fallback).
  const query = new URLSearchParams(withUserParams()).toString();
  return request(`/api/activities/recent?${query}`);
}

export function getActiveCropCycles() {
  const query = new URLSearchParams(withUserParams()).toString();
  return request(`/api/crop-cycles/active?${query}`);
}

export function getHealth() {
  // Returns { status, database: "connected" | "not_connected", ... }.
  return request("/api/health");
}

export function resetUserData() {
  return request("/api/system/reset-user-data", {
    method: "POST",
    body: JSON.stringify({ userId: getGuestUserId() })
  });
}
