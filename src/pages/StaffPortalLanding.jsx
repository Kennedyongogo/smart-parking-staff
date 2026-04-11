import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { getBrowserGeoOnce, parkingLoginRequest, persistStaffParkingSession } from "../parkingApi";
import {
  Box,
  Typography,
  Button,
  TextField,
  InputAdornment,
  IconButton,
  Checkbox,
  FormControlLabel,
  Grid,
  Stack,
  Link,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Avatar,
  AvatarGroup,
  ThemeProvider,
  createTheme,
  useTheme,
  useMediaQuery,
  CircularProgress,
} from "@mui/material";
import { Helmet } from "react-helmet-async";
import LocalParking from "@mui/icons-material/LocalParking";
import HelpOutline from "@mui/icons-material/HelpOutline";
import DirectionsCar from "@mui/icons-material/DirectionsCar";
import Verified from "@mui/icons-material/Verified";
import BadgeIcon from "@mui/icons-material/Badge";
import Lock from "@mui/icons-material/Lock";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";
import Fingerprint from "@mui/icons-material/Fingerprint";
import ArrowForward from "@mui/icons-material/ArrowForward";
import VerifiedUser from "@mui/icons-material/VerifiedUser";
import Policy from "@mui/icons-material/Policy";
import LockReset from "@mui/icons-material/LockReset";
import Close from "@mui/icons-material/Close";

/** County Parking palette from design snippet (MUI, no Tailwind). */
const cp = {
  primary: "#022448",
  secondary: "#0058be",
  onSurface: "#111c2d",
  onSurfaceVariant: "#43474e",
  outline: "#74777f",
  outlineVariant: "#c4c6cf",
  surface: "#f9f9ff",
  surfaceContainerLowest: "#ffffff",
  surfaceContainerLow: "#f0f3ff",
  surfaceContainer: "#e7eeff",
  surfaceVariant: "#d8e3fb",
  secondaryFixed: "#d8e2ff",
  tertiaryFixedDim: "#4cd7f6",
  error: "#ba1a1a",
  onPrimary: "#ffffff",
  primaryContainer: "#1e3a5f",
  inversePrimary: "#adc8f5",
};

const staffPortalTheme = createTheme({
  palette: {
    primary: { main: cp.primary, contrastText: cp.onPrimary },
    secondary: { main: cp.secondary, contrastText: cp.onPrimary },
    background: { default: cp.surface, paper: cp.surfaceContainerLowest },
    text: { primary: cp.onSurface, secondary: cp.onSurfaceVariant },
    error: { main: cp.error },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h1: { fontFamily: '"Manrope", "Inter", sans-serif', fontWeight: 800 },
    h2: { fontFamily: '"Manrope", "Inter", sans-serif', fontWeight: 800 },
    h3: { fontFamily: '"Manrope", "Inter", sans-serif', fontWeight: 700 },
    h4: { fontFamily: '"Manrope", "Inter", sans-serif', fontWeight: 700 },
    button: { fontWeight: 700, textTransform: "none" },
  },
  shape: { borderRadius: 12 },
});

const glassCardSx = {
  background: "rgba(255, 255, 255, 0.85)",
  backdropFilter: "blur(16px)",
  WebkitBackdropFilter: "blur(16px)",
  border: "1px solid rgba(255, 255, 255, 0.3)",
  borderRadius: "24px",
  boxShadow: "0 25px 50px -12px rgba(2, 36, 72, 0.18)",
};

/** Viewport shell — one screen, no page scroll (aligned with admin portal login). */
const viewportShellSx = {
  flex: 1,
  display: "flex",
  flexDirection: "column",
  width: "100%",
  maxWidth: "100vw",
  minWidth: 0,
  height: "100dvh",
  maxHeight: "100dvh",
  minHeight: "100dvh",
  overflow: "hidden",
  position: "relative",
  boxSizing: "border-box",
  bgcolor: cp.surface,
  backgroundImage: `
    radial-gradient(at 0% 0%, hsla(210,100%,95%,1) 0, transparent 50%),
    radial-gradient(at 100% 0%, hsla(200,100%,92%,1) 0, transparent 50%),
    radial-gradient(at 100% 100%, hsla(220,100%,96%,1) 0, transparent 50%),
    radial-gradient(at 0% 100%, hsla(190,100%,94%,1) 0, transparent 50%)
  `,
  WebkitFontSmoothing: "antialiased",
};

const dotGridSx = {
  pointerEvents: "none",
  position: "fixed",
  inset: 0,
  zIndex: 0,
  opacity: 0.03,
  backgroundImage: `radial-gradient(${cp.primary} 0.5px, transparent 0.5px)`,
  backgroundSize: "24px 24px",
};

export default function StaffPortalLanding() {
  const navigate = useNavigate();
  const theme = useTheme();
  const isShortHeight = useMediaQuery("(max-height: 720px)");
  const isVeryShortHeight = useMediaQuery("(max-height: 600px)");

  const statCardSx = {
    p: isShortHeight ? 1.5 : 2,
    borderRadius: "16px",
    bgcolor: "rgba(255,255,255,0.4)",
    border: "1px solid rgba(255,255,255,0.2)",
    boxShadow: "0 1px 2px rgba(2,36,72,0.06)",
    display: "flex",
    flexDirection: "column",
    gap: 0.5,
  };

  const [showPassword, setShowPassword] = useState(false);
  const [stayLoggedIn, setStayLoggedIn] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  useEffect(() => {
    try {
      const u = JSON.parse(localStorage.getItem("user") || "{}");
      const t = localStorage.getItem("token");
      if (t && u.role === "staff") navigate("/parking-portal", { replace: true });
    } catch {
      /* ignore */
    }
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const em = String(email).trim().toLowerCase();
    if (!em || !password) {
      Swal.fire({ icon: "warning", title: "Sign in", text: "Enter your work email and password." });
      return;
    }
    setLoginLoading(true);
    try {
      const geo = await getBrowserGeoOnce({
        timeoutMs: 20000,
        maximumAge: 0,
        enableHighAccuracy: true,
      });
      const { ok, payload } = await parkingLoginRequest(em, password, geo);
      const inner = payload?.data;
      if (!ok || !payload?.success) {
        const msg = payload?.message || "Invalid credentials.";
        Swal.fire({ icon: "error", title: "Sign in failed", text: msg });
        return;
      }
      if (inner?.requiresMfa) {
        Swal.fire({
          icon: "info",
          title: "MFA required",
          text: inner.message || "Sign in with your authenticator code is not supported in this portal yet.",
        });
        return;
      }
      if (!inner?.accessToken || !inner?.user) {
        Swal.fire({ icon: "error", title: "Sign in failed", text: "Invalid response from server." });
        return;
      }
      if (inner.user.role !== "staff") {
        Swal.fire({
          icon: "warning",
          title: "Staff portal only",
          text: "This entrance is for parking staff accounts. Use the admin or driver app for other roles.",
        });
        return;
      }
      persistStaffParkingSession(inner);
      if (stayLoggedIn) {
        try {
          localStorage.setItem("staff_parking_stay_logged_in", "1");
        } catch {
          /* ignore */
        }
      }
      Swal.fire({ icon: "success", title: "Welcome", timer: 900, showConfirmButton: false });
      navigate("/parking-portal", { replace: true });
    } catch (err) {
      Swal.fire({ icon: "error", title: "Network error", text: err?.message || "Could not reach the server." });
    } finally {
      setLoginLoading(false);
    }
  };

  return (
    <ThemeProvider theme={staffPortalTheme}>
      <Helmet>
        <title>Staff Portal | County Parking Portal</title>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700;800&family=Inter:wght@300;400;500;600&display=swap"
        />
      </Helmet>

      <Box sx={viewportShellSx}>
        <Box sx={dotGridSx} aria-hidden />

        <Box
          component="header"
          sx={{
            flexShrink: 0,
            zIndex: 50,
            bgcolor: "transparent",
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{
              px: { xs: 2, md: 3 },
              py: isShortHeight ? 1 : 1.5,
              maxWidth: { xs: "100%", md: 1536 },
              mx: "auto",
              width: "100%",
              minWidth: 0,
              boxSizing: "border-box",
              gap: 1,
            }}
          >
            <Stack
              direction="row"
              alignItems="center"
              spacing={1.5}
              sx={{ minWidth: 0, flexGrow: 0, flexShrink: 1, maxWidth: { xs: "calc(100% - 52px)", sm: "none" } }}
            >
              <Box
                sx={{
                  width: 40,
                  height: 40,
                  flexShrink: 0,
                  borderRadius: "50%",
                  background: `linear-gradient(135deg, ${cp.primary} 0%, ${cp.primaryContainer} 100%)`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#fff",
                  boxShadow: "0 10px 15px -3px rgba(2,36,72,0.2)",
                }}
              >
                <LocalParking sx={{ fontSize: 22 }} />
              </Box>
              <Typography
                component="div"
                variant="h6"
                sx={{
                  fontFamily: '"Manrope", sans-serif',
                  fontWeight: 800,
                  letterSpacing: "-0.02em",
                  color: "#0d47a1",
                  fontSize: { xs: "1rem", sm: "1.15rem", md: "1.25rem" },
                  lineHeight: 1.2,
                  flexGrow: 0,
                  flexShrink: 1,
                  minWidth: 0,
                  width: "auto",
                  maxWidth: "100%",
                  whiteSpace: "normal",
                  overflowWrap: "break-word",
                  wordBreak: "break-word",
                }}
              >
                County Parking Portal
              </Typography>
            </Stack>
            <Stack direction="row" alignItems="center" spacing={3} sx={{ flexShrink: 0, flexGrow: 0 }}>
              <Stack
                direction="row"
                alignItems="center"
                spacing={1}
                sx={{
                  display: { xs: "none", md: "flex" },
                  px: 2,
                  py: 1,
                  bgcolor: "rgba(255,255,255,0.5)",
                  backdropFilter: "blur(8px)",
                  borderRadius: 999,
                  border: "1px solid rgba(255,255,255,0.2)",
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#0d47a1",
                }}
              >
                <Box
                  sx={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    bgcolor: "#22c55e",
                    boxShadow: "0 0 12px rgba(0, 179, 209, 0.45)",
                    animation: "pulse 2s ease-in-out infinite",
                    "@keyframes pulse": {
                      "0%, 100%": { opacity: 1 },
                      "50%": { opacity: 0.6 },
                    },
                  }}
                />
                ALL LOTS OPERATIONAL
              </Stack>
              <IconButton aria-label="help" sx={{ color: "#0d47a1" }}>
                <HelpOutline />
              </IconButton>
            </Stack>
          </Stack>
        </Box>

        <Box
          component="main"
          sx={{
            flex: "1 1 0%",
            minHeight: 0,
            minWidth: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            px: { xs: 2, sm: 3 },
            py: isShortHeight ? 0.5 : 1,
            position: "relative",
            zIndex: 1,
            overflow: "hidden",
          }}
        >
          <Grid
            container
            spacing={{ xs: 2, lg: 4 }}
            alignItems="center"
            sx={{
              maxWidth: 1152,
              width: "100%",
              maxHeight: "100%",
              minHeight: 0,
              minWidth: 0,
              mx: "auto",
              justifyContent: "center",
            }}
          >
            <Grid
              size={{ xs: 12, lg: 6 }}
              sx={{
                display: { xs: "none", lg: "flex" },
                minHeight: 0,
                minWidth: 0,
                maxHeight: "100%",
                overflow: "hidden",
                alignItems: "center",
              }}
            >
              <Stack
                spacing={isShortHeight ? 2 : 3}
                sx={{
                  width: "100%",
                  maxWidth: 520,
                  minHeight: 0,
                  maxHeight: "100%",
                  justifyContent: "center",
                  overflow: "hidden",
                }}
              >
                <Stack spacing={isShortHeight ? 1 : 1.5}>
                  <Typography
                    variant="h2"
                    sx={{
                      fontFamily: '"Manrope", sans-serif',
                      fontWeight: 800,
                      fontSize: isShortHeight
                        ? "clamp(1.35rem, 2.5vh + 0.5rem, 2.25rem)"
                        : "clamp(1.5rem, 2.8vh + 0.5rem, 2.75rem)",
                      lineHeight: 1.12,
                      color: cp.primary,
                    }}
                  >
                    Precision Management
                    <br />
                    <Box component="span" sx={{ color: cp.secondary }}>
                      for Urban Spaces.
                    </Box>
                  </Typography>
                  {!isVeryShortHeight && (
                    <Typography
                      sx={{
                        color: cp.onSurfaceVariant,
                        fontSize: "clamp(0.8rem, 1.1vh + 0.35rem, 1.05rem)",
                        maxWidth: 420,
                        lineHeight: 1.45,
                        ...(isShortHeight
                          ? {
                              display: "-webkit-box",
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: "vertical",
                              overflow: "hidden",
                            }
                          : {}),
                      }}
                    >
                      Access the professional suite for county parking enforcement, lot maintenance, and real-time space
                      analytics.
                    </Typography>
                  )}
                </Stack>

                <Grid container spacing={isShortHeight ? 1 : 1.5}>
                  <Grid size={{ xs: 6 }}>
                    <Box sx={statCardSx}>
                      <DirectionsCar sx={{ fontSize: isShortHeight ? 26 : 30, color: cp.secondary }} />
                      <Box>
                        <Typography sx={{ fontSize: "clamp(1.1rem, 2vh + 0.35rem, 1.5rem)", fontWeight: 800, color: cp.primary }}>
                          1,247
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{ color: cp.onSurfaceVariant, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em" }}
                        >
                          Spaces Managed Today
                        </Typography>
                      </Box>
                    </Box>
                  </Grid>
                  <Grid size={{ xs: 6 }}>
                    <Box sx={statCardSx}>
                      <Verified sx={{ fontSize: isShortHeight ? 26 : 30, color: cp.tertiaryFixedDim }} />
                      <Box>
                        <Typography sx={{ fontSize: "clamp(1.1rem, 2vh + 0.35rem, 1.5rem)", fontWeight: 800, color: cp.primary }}>
                          98%
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{ color: cp.onSurfaceVariant, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em" }}
                        >
                          Driver Satisfaction
                        </Typography>
                      </Box>
                    </Box>
                  </Grid>
                  {!isVeryShortHeight && (
                    <Grid size={{ xs: 12 }}>
                      <Box
                        sx={{
                          ...statCardSx,
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                        }}
                      >
                        <Stack direction="row" alignItems="center" spacing={2}>
                          <AvatarGroup
                            max={4}
                            sx={{
                              "& .MuiAvatar-root": {
                                width: isShortHeight ? 32 : 36,
                                height: isShortHeight ? 32 : 36,
                                border: "2px solid #fff",
                              },
                            }}
                          >
                            <Avatar alt="" sx={{ bgcolor: cp.primaryContainer, color: "#fff", fontSize: 14 }}>
                              JD
                            </Avatar>
                            <Avatar alt="" sx={{ bgcolor: cp.secondary, color: "#fff", fontSize: 14 }}>
                              LS
                            </Avatar>
                            <Avatar alt="" sx={{ bgcolor: cp.outline, color: "#fff", fontSize: 14 }}>
                              RC
                            </Avatar>
                            <Avatar sx={{ bgcolor: cp.secondaryFixed, color: cp.secondary, fontSize: 12, fontWeight: 700 }}>+12</Avatar>
                          </AvatarGroup>
                          <Typography sx={{ fontSize: "0.875rem", fontWeight: 600, color: cp.primary }}>15 Active Staff on Duty</Typography>
                        </Stack>
                        <Box sx={{ width: 128, height: 8, bgcolor: cp.surfaceContainer, borderRadius: 999, overflow: "hidden" }}>
                          <Box sx={{ height: "100%", width: "66%", bgcolor: cp.secondary, borderRadius: 999 }} />
                        </Box>
                      </Box>
                    </Grid>
                  )}
                </Grid>
              </Stack>
            </Grid>

            <Grid
              size={{ xs: 12, lg: 6 }}
              sx={{
                minHeight: 0,
                minWidth: 0,
                maxHeight: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              }}
            >
              <Stack
                alignItems="center"
                sx={{
                  width: "100%",
                  maxWidth: 440,
                  minHeight: 0,
                  maxHeight: "100%",
                  overflow: "hidden",
                  py: 0.5,
                  boxSizing: "border-box",
                }}
              >
                <Box
                  sx={{
                    ...glassCardSx,
                    width: "100%",
                    maxWidth: "100%",
                    boxSizing: "border-box",
                    p: isShortHeight ? { xs: 2.5, sm: 3 } : { xs: 3, sm: 4 },
                    position: "relative",
                    overflow: "hidden",
                    flexShrink: 0,
                  }}
                >
                  <Box
                    sx={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      right: 0,
                      height: 4,
                      background: `linear-gradient(90deg, ${cp.secondary}, ${cp.tertiaryFixedDim})`,
                    }}
                  />
                  <Box sx={{ mb: isShortHeight ? 2 : 2.5, mt: 0.5 }}>
                    <Typography
                      variant="h5"
                      sx={{
                        fontFamily: '"Manrope", sans-serif',
                        fontWeight: 700,
                        color: cp.primary,
                        mb: 0.5,
                        fontSize: isShortHeight ? "1.1rem" : "1.25rem",
                      }}
                    >
                      Good Morning, Officer
                    </Typography>
                    <Typography variant="body2" sx={{ color: cp.onSurfaceVariant, fontSize: isShortHeight ? "0.8rem" : "0.875rem" }}>
                      Please enter your credentials to access the secure terminal.
                    </Typography>
                  </Box>

                  <Box component="form" onSubmit={handleSubmit} noValidate>
                    <Stack spacing={isShortHeight ? 1.75 : 2.25}>
                      <Box>
                        <Typography
                          component="label"
                          htmlFor="employee-id"
                          variant="caption"
                          sx={{ display: "block", fontWeight: 700, color: cp.secondary, textTransform: "uppercase", letterSpacing: "0.12em", mb: 0.75, ml: 0.5 }}
                        >
                          Work email
                        </Typography>
                        <TextField
                          id="employee-id"
                          name="employeeId"
                          type="email"
                          placeholder="you@county.gov"
                          value={email}
                          onChange={(ev) => setEmail(ev.target.value)}
                          fullWidth
                          autoComplete="username"
                          disabled={loginLoading}
                          InputProps={{
                            startAdornment: (
                              <InputAdornment position="start">
                                <BadgeIcon sx={{ color: cp.outline, ml: 0.5 }} />
                              </InputAdornment>
                            ),
                          }}
                          sx={{
                            "& .MuiOutlinedInput-root": {
                              bgcolor: cp.surfaceContainerLowest,
                              borderRadius: "12px",
                              pl: 1,
                              "& fieldset": { border: "none" },
                              "&:hover fieldset": { border: "none" },
                              "&.Mui-focused fieldset": { border: `2px solid ${cp.secondary}33` },
                            },
                            "& input": { color: cp.primary, fontWeight: 500, py: isShortHeight ? 1.25 : 1.5 },
                          }}
                        />
                      </Box>
                      <Box>
                        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.75, ml: 0.5 }}>
                          <Typography
                            component="label"
                            htmlFor="password"
                            variant="caption"
                            sx={{ fontWeight: 700, color: cp.secondary, textTransform: "uppercase", letterSpacing: "0.12em" }}
                          >
                            Password
                          </Typography>
                          <Button type="button" size="small" onClick={() => setResetOpen(true)} sx={{ minWidth: 0, p: 0, fontSize: 12, fontWeight: 600 }}>
                            Forgot password?
                          </Button>
                        </Stack>
                        <TextField
                          id="password"
                          name="password"
                          type={showPassword ? "text" : "password"}
                          placeholder="••••••••"
                          value={password}
                          onChange={(ev) => setPassword(ev.target.value)}
                          fullWidth
                          autoComplete="current-password"
                          disabled={loginLoading}
                          InputProps={{
                            startAdornment: (
                              <InputAdornment position="start">
                                <Lock sx={{ color: cp.outline, ml: 0.5 }} />
                              </InputAdornment>
                            ),
                            endAdornment: (
                              <InputAdornment position="end">
                                <IconButton edge="end" aria-label="toggle password" onClick={() => setShowPassword((v) => !v)} sx={{ color: cp.outline }}>
                                  {showPassword ? <VisibilityOff /> : <Visibility />}
                                </IconButton>
                              </InputAdornment>
                            ),
                          }}
                          sx={{
                            "& .MuiOutlinedInput-root": {
                              bgcolor: cp.surfaceContainerLowest,
                              borderRadius: "12px",
                              pl: 1,
                              "& fieldset": { border: "none" },
                              "&.Mui-focused fieldset": { border: `2px solid ${cp.secondary}33` },
                            },
                            "& input": { color: cp.primary, fontWeight: 500, py: isShortHeight ? 1.25 : 1.5 },
                          }}
                        />
                      </Box>
                      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ py: isShortHeight ? 0.25 : 0.5 }}>
                        <FormControlLabel
                          control={
                            <Checkbox
                              checked={stayLoggedIn}
                              onChange={(e) => setStayLoggedIn(e.target.checked)}
                              color="secondary"
                              sx={{ "& .MuiSvgIcon-root": { fontSize: 22 } }}
                            />
                          }
                          label={<Typography sx={{ fontSize: "0.875rem", fontWeight: 500, color: cp.onSurfaceVariant }}>Stay logged in</Typography>}
                        />
                        <Button type="button" startIcon={<Fingerprint />} sx={{ borderRadius: 999, color: cp.primary, fontSize: 12, fontWeight: 600 }}>
                          Biometrics
                        </Button>
                      </Stack>
                      <Button
                        type="submit"
                        fullWidth
                        variant="contained"
                        disabled={loginLoading}
                        endIcon={loginLoading ? <CircularProgress size={18} color="inherit" /> : <ArrowForward sx={{ fontSize: 18 }} />}
                        sx={{
                          py: isShortHeight ? 1.25 : 1.5,
                          borderRadius: "12px",
                          fontWeight: 700,
                          fontSize: "0.875rem",
                          letterSpacing: "0.06em",
                          background: `linear-gradient(135deg, ${cp.primary} 0%, ${cp.primaryContainer} 100%)`,
                          boxShadow: "0 20px 25px -5px rgba(2,36,72,0.25)",
                          "&:active": { transform: "scale(0.98)" },
                          "&:hover": { background: `linear-gradient(135deg, ${cp.primaryContainer} 0%, ${cp.primary} 100%)` },
                        }}
                      >
                        {loginLoading ? "Signing in…" : "Secure Access"}
                      </Button>
                    </Stack>
                  </Box>

                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="center"
                    spacing={2}
                    sx={{
                      mt: isShortHeight ? 2 : 2.5,
                      pt: isShortHeight ? 2 : 2.5,
                      borderTop: `1px solid ${cp.surfaceVariant}`,
                      flexWrap: "wrap",
                      gap: 1,
                    }}
                  >
                    <Stack direction="row" alignItems="center" spacing={0.75} sx={{ fontSize: 12, fontWeight: 500, color: cp.onSurfaceVariant }}>
                      <VerifiedUser sx={{ fontSize: 16, color: "#16a34a" }} />
                      SSL Encrypted
                    </Stack>
                    <Box sx={{ width: 4, height: 4, borderRadius: "50%", bgcolor: cp.outlineVariant }} />
                    <Stack direction="row" alignItems="center" spacing={0.75} sx={{ fontSize: 12, fontWeight: 500, color: cp.onSurfaceVariant }}>
                      <Policy sx={{ fontSize: 16, color: cp.secondary }} />
                      Bureau Policy V.4
                    </Stack>
                  </Stack>
                </Box>

                {!isVeryShortHeight && (
                  <Typography
                    variant="caption"
                    sx={{
                      mt: isShortHeight ? 1.5 : 2,
                      textAlign: "center",
                      color: cp.onSurfaceVariant,
                      maxWidth: 400,
                      lineHeight: 1.45,
                      px: 1,
                      fontSize: "0.7rem",
                      flexShrink: 0,
                    }}
                  >
                    Access is restricted to authorized personnel only.
                    <br />
                    Activity is monitored and logged by the{" "}
                    <Box component="span" sx={{ fontWeight: 700 }}>
                      County Security Operations Center
                    </Box>
                    .
                  </Typography>
                )}
              </Stack>
            </Grid>
          </Grid>
        </Box>

        <Dialog open={resetOpen} onClose={() => setResetOpen(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { ...glassCardSx, borderRadius: "24px" } }}>
          <DialogTitle sx={{ pr: 1, pt: 2 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
              <Stack direction="row" spacing={2} alignItems="flex-start">
                <Box
                  sx={{
                    width: 48,
                    height: 48,
                    borderRadius: "50%",
                    bgcolor: cp.secondaryFixed,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: cp.secondary,
                  }}
                >
                  <LockReset />
                </Box>
                <Typography variant="h6" sx={{ fontFamily: '"Manrope", sans-serif', fontWeight: 700, color: cp.primary, pt: 0.5 }}>
                  Reset Password
                </Typography>
              </Stack>
              <IconButton aria-label="close" onClick={() => setResetOpen(false)} sx={{ color: cp.outline, mt: -0.5 }}>
                <Close />
              </IconButton>
            </Stack>
          </DialogTitle>
          <DialogContent>
            <Typography variant="body2" sx={{ color: cp.onSurfaceVariant, mb: 2, lineHeight: 1.6 }}>
              Enter your registered employee email to receive a secure recovery token.
            </Typography>
            <TextField
              type="email"
              placeholder="officer@county.gov"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              fullWidth
              sx={{
                mb: 2,
                "& .MuiOutlinedInput-root": {
                  bgcolor: cp.surfaceContainer,
                  borderRadius: "12px",
                  "& fieldset": { border: "none" },
                  "&.Mui-focused fieldset": { border: `2px solid ${cp.secondary}33` },
                },
              }}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 3 }}>
            <Button
              fullWidth
              variant="contained"
              onClick={() => setResetOpen(false)}
              sx={{ py: 1.5, borderRadius: "12px", fontWeight: 700, bgcolor: cp.secondary, "&:hover": { bgcolor: "#004395" } }}
            >
              Send Reset Link
            </Button>
          </DialogActions>
        </Dialog>

        <Box
          component="footer"
          sx={{
            flexShrink: 0,
            width: "100%",
            maxWidth: "100%",
            minWidth: 0,
            boxSizing: "border-box",
            bgcolor: "transparent",
            position: "relative",
            zIndex: 1,
            px: { xs: 2, sm: 3 },
            py: isShortHeight ? 1 : 1.5,
          }}
        >
          <Stack
            direction={{ xs: "column", sm: "row" }}
            alignItems="center"
            justifyContent="center"
            spacing={{ xs: 1.25, sm: 2 }}
            useFlexGap
            sx={{ width: "100%", maxWidth: "100%", minWidth: 0, flexWrap: "wrap", rowGap: 1.25, columnGap: 2 }}
          >
            <Typography
              variant="caption"
              component="div"
              sx={{
                fontFamily: '"Inter", sans-serif',
                letterSpacing: { xs: "0.03em", sm: "0.06em", md: "0.08em" },
                textTransform: "uppercase",
                opacity: 0.85,
                color: "#1565c0",
                textAlign: "center",
                width: "100%",
                maxWidth: "100%",
                minWidth: 0,
                fontSize: { xs: "0.62rem", sm: "0.7rem", md: "0.75rem" },
                lineHeight: 1.45,
                overflowWrap: "break-word",
                wordBreak: "break-word",
                px: { xs: 0.5, sm: 0 },
              }}
            >
              © 2024 County Parking Management Bureau. Secure Staff Access Only.
            </Typography>
            <Stack
              direction="row"
              flexWrap="wrap"
              justifyContent="center"
              alignItems="center"
              useFlexGap
              sx={{
                width: { xs: "100%", sm: "auto" },
                maxWidth: "100%",
                minWidth: 0,
                rowGap: 0.75,
                columnGap: { xs: 1.5, sm: 2, md: 3 },
              }}
            >
              {["Privacy Policy", "System Status", "Contact Admin"].map((label) => (
                <Link
                  key={label}
                  href="#"
                  underline="hover"
                  variant="caption"
                  sx={{
                    letterSpacing: { xs: "0.04em", sm: "0.08em" },
                    textTransform: "uppercase",
                    opacity: 0.85,
                    color: "#1565c0",
                    fontSize: { xs: "0.62rem", sm: "0.7rem", md: "0.75rem" },
                    whiteSpace: "nowrap",
                    flexShrink: 0,
                  }}
                >
                  {label}
                </Link>
              ))}
            </Stack>
          </Stack>
        </Box>
      </Box>
    </ThemeProvider>
  );
}
