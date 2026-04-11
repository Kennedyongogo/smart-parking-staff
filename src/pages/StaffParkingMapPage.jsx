import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Box, Typography, Stack, Paper, CircularProgress, Alert, Checkbox, FormControlLabel } from "@mui/material";
import StaffParkingMapHeader from "../components/StaffParkingMapHeader";
import { MapContainer, TileLayer, Polygon, Tooltip as LeafletTooltip, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  clearStaffParkingSession,
  fetchLotSpaces,
  fetchStaffParkingLots,
  getParkingUser,
  recordFieldPresencePing,
} from "../parkingApi";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

const cp = {
  primary: "#022448",
  secondary: "#0058be",
  onSurface: "#111c2d",
  onSurfaceVariant: "#43474e",
  outlineVariant: "#c4c6cf",
  surface: "#f9f9ff",
};

const LOT_COLORS = ["#1e40af", "#0d9488", "#7c3aed", "#b45309", "#be123c", "#15803d"];

function ringToLatLngs(ring) {
  if (!Array.isArray(ring)) return [];
  return ring
    .map((pt) => {
      if (!Array.isArray(pt) || pt.length < 2) return null;
      const [lng, lat] = pt;
      if (typeof lat !== "number" || typeof lng !== "number" || Number.isNaN(lat) || Number.isNaN(lng)) return null;
      return [lat, lng];
    })
    .filter(Boolean);
}

function boundsFromLatLngs(latLngs) {
  let n = 0;
  let b = null;
  for (const ll of latLngs) {
    if (ll && typeof ll[0] === "number" && typeof ll[1] === "number") {
      if (!b) b = L.latLngBounds(ll, ll);
      else b.extend(ll);
      n += 1;
    }
  }
  return n && b?.isValid?.() ? b : null;
}

function collectBoundsFromPolygons(polygons) {
  const pts = [];
  for (const poly of polygons) {
    const ring = poly?.coordinates?.[0];
    if (!ring) continue;
    for (const ll of ringToLatLngs(ring)) pts.push(ll);
  }
  return boundsFromLatLngs(pts);
}

function FitBounds({ bounds }) {
  const map = useMap();
  useEffect(() => {
    if (bounds && bounds.isValid()) {
      map.invalidateSize();
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: 19, animate: false });
    }
  }, [map, bounds]);
  return null;
}

export default function StaffParkingMapPage() {
  const navigate = useNavigate();
  const user = getParkingUser();
  const token = typeof localStorage !== "undefined" ? localStorage.getItem("token") : null;
  const allowed = token && user?.role === "staff";

  const [showLotBoundaries, setShowLotBoundaries] = useState(true);
  const [showBays, setShowBays] = useState(true);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lots, setLots] = useState([]);
  const [spacesByLotId, setSpacesByLotId] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const list = await fetchStaffParkingLots();
      setLots(list);
      const entries = await Promise.all(
        list.map(async (lot) => {
          try {
            const spaces = await fetchLotSpaces(lot.id);
            return [lot.id, spaces];
          } catch {
            return [lot.id, []];
          }
        })
      );
      setSpacesByLotId(Object.fromEntries(entries));
    } catch (e) {
      setError(e.message || "Could not load map data");
      setLots([]);
      setSpacesByLotId({});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  /** Fit map to all geometry so the view does not jump when layers are toggled off in the legend. */
  const mapBounds = useMemo(() => {
    const lotPolys = [];
    for (const lot of lots) {
      if (lot?.polygon) lotPolys.push(lot.polygon);
    }
    const spacePolys = [];
    for (const lot of lots) {
      const spaces = spacesByLotId[lot.id] || [];
      for (const s of spaces) {
        if (s?.polygon) spacePolys.push(s.polygon);
      }
    }
    const b1 = collectBoundsFromPolygons(lotPolys);
    const b2 = collectBoundsFromPolygons(spacePolys);
    if (b1?.isValid?.() && b2?.isValid?.()) return b1.extend(b2);
    if (b1?.isValid?.()) return b1;
    if (b2?.isValid?.()) return b2;
    return L.latLngBounds([
      [-1.29, 36.82],
      [-1.28, 36.84],
    ]);
  }, [lots, spacesByLotId]);

  const defaultCenter = useMemo(() => {
    const c = mapBounds.getCenter();
    return [c.lat, c.lng];
  }, [mapBounds]);

  /** Stream location while on this page so admin map gets coords soon after GPS is allowed (not only every 2 min). */
  useEffect(() => {
    const fieldSessionId = localStorage.getItem("fieldSessionId");
    if (!fieldSessionId || typeof navigator === "undefined" || !navigator.geolocation) return undefined;

    let cancelled = false;
    let lastSent = 0;
    const minMsBetweenPings = 20000;

    const sendPing = async (lat, lng, accuracy_m) => {
      if (cancelled || lat == null || lng == null || Number.isNaN(lat) || Number.isNaN(lng)) return;
      const now = Date.now();
      if (now - lastSent < minMsBetweenPings) return;
      lastSent = now;
      try {
        await recordFieldPresencePing({
          fieldSessionId,
          lat,
          lng,
          accuracy_m: accuracy_m != null && Number.isFinite(accuracy_m) ? accuracy_m : undefined,
          source: "browser_gps",
        });
      } catch {
        /* e.g. session closed, token expired */
      }
    };

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        void sendPing(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
      },
      () => {
        /* denied or unavailable */
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 }
    );

    return () => {
      cancelled = true;
      navigator.geolocation.clearWatch(watchId);
    };
  }, []);

  const handleLogout = async () => {
    await clearStaffParkingSession();
    navigate("/", { replace: true });
  };

  if (!allowed) {
    return <Navigate to="/" replace />;
  }

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100dvh",
        maxHeight: "100dvh",
        overflow: "hidden",
        bgcolor: cp.surface,
      }}
    >
      <StaffParkingMapHeader user={user} onSignOut={handleLogout} />

      <Box sx={{ flex: 1, minHeight: 0, position: "relative", display: "flex" }}>
        {loading && (
          <Box
            sx={{
              position: "absolute",
              inset: 0,
              zIndex: 1200,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              bgcolor: "rgba(255,255,255,0.75)",
            }}
          >
            <CircularProgress sx={{ color: cp.secondary }} />
          </Box>
        )}
        {error && (
          <Box sx={{ position: "absolute", top: 12, left: 12, right: 12, zIndex: 1100, maxWidth: 480 }}>
            <Alert severity="error" onClose={() => setError("")}>
              {error}
            </Alert>
          </Box>
        )}

        <Box sx={{ position: "absolute", left: 12, bottom: 12, zIndex: 1000, maxWidth: 300 }}>
          <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: "rgba(255,255,255,0.96)" }}>
            <Typography variant="caption" fontWeight={700} color={cp.primary} display="block" sx={{ mb: 1 }}>
              Legend & layers
            </Typography>
            <Stack spacing={0.5} sx={{ mb: 1.25 }}>
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={showLotBoundaries}
                    onChange={(e) => setShowLotBoundaries(e.target.checked)}
                    sx={{ py: 0 }}
                  />
                }
                label={
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ minHeight: 28 }}>
                    <Box
                      sx={{
                        width: 22,
                        height: 14,
                        borderRadius: 0.5,
                        bgcolor: LOT_COLORS[0],
                        opacity: 0.35,
                        border: `2px solid ${LOT_COLORS[0]}`,
                        flexShrink: 0,
                      }}
                    />
                    <Typography variant="body2" sx={{ fontSize: "0.8125rem", fontWeight: 600 }}>
                      Lot boundaries
                    </Typography>
                  </Stack>
                }
                sx={{ m: 0, alignItems: "center", mr: 0 }}
              />
              <FormControlLabel
                control={
                  <Checkbox size="small" checked={showBays} onChange={(e) => setShowBays(e.target.checked)} sx={{ py: 0 }} />
                }
                label={
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ minHeight: 28 }}>
                    <Box
                      sx={{
                        width: 22,
                        height: 14,
                        borderRadius: 0.5,
                        background: "linear-gradient(90deg, #22c55e 33%, #fb923c 33% 66%, #94a3b8 66%)",
                        border: "1px solid #64748b",
                        flexShrink: 0,
                      }}
                    />
                    <Typography variant="body2" sx={{ fontSize: "0.8125rem", fontWeight: 600 }}>
                      Parking bays (spaces)
                    </Typography>
                  </Stack>
                }
                sx={{ m: 0, alignItems: "center", mr: 0 }}
              />
            </Stack>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.75, fontWeight: 600 }}>
              Bay fill (when bays on)
            </Typography>
            <Stack spacing={0.65}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Box sx={{ width: 20, height: 12, borderRadius: 0.5, bgcolor: "#22c55e", opacity: 0.45, border: "1px solid #15803d" }} />
                <Typography variant="caption">Available</Typography>
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                <Box sx={{ width: 20, height: 12, borderRadius: 0.5, bgcolor: "#f97316", opacity: 0.5, border: "1px solid #c2410c" }} />
                <Typography variant="caption">Occupied</Typography>
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                <Box sx={{ width: 20, height: 12, borderRadius: 0.5, bgcolor: "#94a3b8", opacity: 0.55, border: "1px solid #64748b" }} />
                <Typography variant="caption">Blocked</Typography>
              </Stack>
            </Stack>
          </Paper>
        </Box>

        <MapContainer center={defaultCenter} zoom={16} style={{ height: "100%", width: "100%" }} scrollWheelZoom>
          <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <FitBounds bounds={mapBounds} />
          {showLotBoundaries &&
            lots.map((lot, idx) => {
              const ring = lot?.polygon?.coordinates?.[0];
              if (!ring?.length) return null;
              const positions = ringToLatLngs(ring);
              if (positions.length < 3) return null;
              const color = LOT_COLORS[idx % LOT_COLORS.length];
              return (
                <Polygon
                  key={`lot-${lot.id}`}
                  positions={positions}
                  pathOptions={{ color, weight: 3, fillColor: color, fillOpacity: 0.12 }}
                >
                  <LeafletTooltip sticky>
                    <Typography variant="body2" fontWeight={700}>
                      {lot.name}
                    </Typography>
                    <Typography variant="caption" display="block">
                      Lot boundary
                    </Typography>
                  </LeafletTooltip>
                </Polygon>
              );
            })}
          {showBays &&
            lots.flatMap((lot) => {
              const spaces = spacesByLotId[lot.id] || [];
              return spaces
                .map((s) => {
                  const ring = s?.polygon?.coordinates?.[0];
                  if (!ring?.length) return null;
                  const positions = ringToLatLngs(ring);
                  if (positions.length < 3) return null;
                  let fill = "#22c55e";
                  let stroke = "#15803d";
                  if (s.is_blocked) {
                    fill = "#94a3b8";
                    stroke = "#64748b";
                  } else if (s.has_active_session) {
                    fill = "#fb923c";
                    stroke = "#c2410c";
                  }
                  return (
                    <Polygon
                      key={`space-${s.id}`}
                      positions={positions}
                      pathOptions={{ color: stroke, weight: 2, fillColor: fill, fillOpacity: 0.38 }}
                    >
                      <LeafletTooltip sticky>
                        <Typography variant="body2" fontWeight={700}>
                          {s.space_label}
                        </Typography>
                        <Typography variant="caption" display="block">
                          {lot.name}
                        </Typography>
                        <Typography variant="caption" display="block">
                          {s.is_blocked ? "Blocked" : s.has_active_session ? "Occupied" : "Available"}
                        </Typography>
                      </LeafletTooltip>
                    </Polygon>
                  );
                })
                .filter(Boolean);
            })}
        </MapContainer>
      </Box>
    </Box>
  );
}
