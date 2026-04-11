import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { ThemeProvider, CssBaseline, Box, Typography, CircularProgress } from "@mui/material";
import { HelmetProvider } from "react-helmet-async";
import { theme } from "./theme";
import "./App.css";
import React, { Suspense, lazy } from "react";

const StaffPortalLanding = lazy(() => import("./pages/StaffPortalLanding"));
const StaffParkingMapPage = lazy(() => import("./pages/StaffParkingMapPage"));

function AppLayout() {
  const location = useLocation();
  const isStaffShell = location.pathname === "/" || location.pathname.startsWith("/parking-portal");

  return (
    <Box
      component="main"
      sx={{
        minHeight: "100dvh",
        width: "100%",
        ...(isStaffShell && {
          height: "100dvh",
          maxHeight: "100dvh",
          overflow: "hidden",
          bgcolor: "transparent",
        }),
      }}
    >
      <Suspense
        fallback={
          <Box
            sx={{
              minHeight: "100dvh",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 2,
              bgcolor: "#f7f9fb",
              px: 2,
            }}
          >
            <CircularProgress sx={{ color: "#0058be" }} />
            <Typography variant="body1" sx={{ fontWeight: 600, color: "#022448" }}>
              County Parking Staff Portal
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Loading…
            </Typography>
          </Box>
        }
      >
        <Routes>
          <Route path="/" element={<StaffPortalLanding />} />
          <Route path="/parking-portal" element={<StaffParkingMapPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Box>
  );
}

function App() {
  return (
    <HelmetProvider>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Router>
          <AppLayout />
        </Router>
      </ThemeProvider>
    </HelmetProvider>
  );
}

export default App;
