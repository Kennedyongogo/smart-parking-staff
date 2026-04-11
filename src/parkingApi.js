/**
 * County parking API (same `/api` proxy as admin — smart-parking-api).
 */

export function persistStaffParkingSession(inner) {
  if (!inner?.accessToken || !inner?.user) return;
  localStorage.setItem("token", inner.accessToken);
  if (inner.refreshToken) localStorage.setItem("refreshToken", inner.refreshToken);
  localStorage.setItem("user", JSON.stringify(inner.user));
  if (inner.user.role) localStorage.setItem("userRole", inner.user.role);
}

export function clearStaffParkingSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("user");
  localStorage.removeItem("userRole");
}

export function getParkingUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    return {};
  }
}

export function parkingAuthHeaders() {
  const token = localStorage.getItem("token");
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function parkingLoginRequest(email, password) {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ email: String(email).trim().toLowerCase(), password }),
  });
  const payload = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, payload };
}

export async function fetchStaffParkingLots() {
  const res = await fetch("/api/parking-lots", { headers: parkingAuthHeaders() });
  const json = await res.json();
  if (!res.ok || !json.success) throw new Error(json.message || "Failed to load parking lots");
  return Array.isArray(json.data) ? json.data : [];
}

export async function fetchLotSpaces(lotId) {
  const res = await fetch(`/api/parking-lots/${lotId}/spaces`, { headers: parkingAuthHeaders() });
  const json = await res.json();
  if (!res.ok || !json.success) throw new Error(json.message || "Failed to load spaces");
  return Array.isArray(json.data) ? json.data : [];
}
