/**
 * County parking API (same `/api` proxy as admin — smart-parking-api).
 */

/**
 * One-shot browser GPS (permission denied / timeout → null).
 * @param {object} [opts]
 * @param {number} [opts.timeoutMs]
 * @param {number} [opts.maximumAge] — 0 = do not use a cached fix (avoids stale/wrong region from an old reading).
 * @param {boolean} [opts.enableHighAccuracy] — prefer GNSS/GPS; slower on some desktops but better on phones.
 */
export function getBrowserGeoOnce(opts = {}) {
  const {
    timeoutMs = 8000,
    maximumAge = 0,
    enableHighAccuracy = true,
  } = opts;
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve(null);
      return;
    }
    const t = setTimeout(() => resolve(null), timeoutMs);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(t);
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy_m: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
        });
      },
      () => {
        clearTimeout(t);
        resolve(null);
      },
      { enableHighAccuracy, timeout: timeoutMs, maximumAge }
    );
  });
}

export function persistStaffParkingSession(inner) {
  if (!inner?.accessToken || !inner?.user) return;
  localStorage.setItem("token", inner.accessToken);
  if (inner.refreshToken) localStorage.setItem("refreshToken", inner.refreshToken);
  localStorage.setItem("user", JSON.stringify(inner.user));
  if (inner.user.role) localStorage.setItem("userRole", inner.user.role);
  if (inner.fieldSessionId) localStorage.setItem("fieldSessionId", inner.fieldSessionId);
}

export async function clearStaffParkingSession() {
  let geo = null;
  try {
    geo = await getBrowserGeoOnce({ timeoutMs: 6000 });
  } catch {
    /* ignore */
  }
  const refreshToken = localStorage.getItem("refreshToken");
  const fieldSessionId = localStorage.getItem("fieldSessionId");
  if (refreshToken) {
    try {
      const body = { refreshToken };
      if (fieldSessionId) body.fieldSessionId = fieldSessionId;
      if (geo?.lat != null && geo?.lng != null) {
        body.lat = geo.lat;
        body.lng = geo.lng;
        if (geo.accuracy_m != null) body.accuracy_m = geo.accuracy_m;
        body.source = "browser_gps";
      }
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
      });
    } catch {
      /* ignore */
    }
  }
  localStorage.removeItem("token");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("user");
  localStorage.removeItem("userRole");
  localStorage.removeItem("fieldSessionId");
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

export async function parkingLoginRequest(email, password, geo) {
  const body = { email: String(email).trim().toLowerCase(), password };
  if (geo?.lat != null && geo?.lng != null) {
    body.lat = geo.lat;
    body.lng = geo.lng;
    if (geo.accuracy_m != null) body.accuracy_m = geo.accuracy_m;
    body.source = "browser_gps";
  }
  if (import.meta.env.DEV) {
    console.log("[Staff login] POST /api/auth/login — body sent (password redacted):", {
      email: body.email,
      password: body.password ? "[redacted]" : undefined,
      lat: body.lat,
      lng: body.lng,
      accuracy_m: body.accuracy_m,
      source: body.source,
    });
  }
  const res = await fetch("/api/auth/login", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
  });
  const payload = await res.json().catch(() => ({}));
  if (import.meta.env.DEV) {
    const d = payload?.data;
    console.log("[Staff login] response", res.status, res.ok ? "OK" : "error", {
      success: payload?.success,
      message: payload?.message,
      requiresMfa: d?.requiresMfa,
      fieldSessionId: d?.fieldSessionId,
      expiresIn: d?.expiresIn,
      user: d?.user,
      accessToken: d?.accessToken ? "[redacted]" : undefined,
      refreshToken: d?.refreshToken ? "[redacted]" : undefined,
    });
  }
  return { ok: res.ok, status: res.status, payload };
}

/** POST /api/field-presence/ping — requires an open portal session (`fieldSessionId` from login). */
export async function recordFieldPresencePing({ fieldSessionId, lat, lng, accuracy_m, source }) {
  const res = await fetch("/api/field-presence/ping", {
    method: "POST",
    credentials: "include",
    headers: parkingAuthHeaders(),
    body: JSON.stringify({
      fieldSessionId,
      lat,
      lng,
      ...(accuracy_m != null ? { accuracy_m } : {}),
      ...(source ? { source } : {}),
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success) {
    const err = new Error(json.message || "Ping failed");
    err.status = res.status;
    throw err;
  }
  return json;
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
