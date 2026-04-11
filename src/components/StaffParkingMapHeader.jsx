import React, { useMemo } from "react";
import { Avatar, Box, Typography, Button, Stack } from "@mui/material";
import LogoutIcon from "@mui/icons-material/Logout";

const cp = {
  secondary: "#0058be",
  onSurface: "#111c2d",
  outlineVariant: "#c4c6cf",
};

function staffProfileImageUrl(profileImage) {
  if (!profileImage || typeof profileImage !== "string") return null;
  const t = profileImage.trim();
  if (!t) return null;
  if (/^https?:\/\//i.test(t)) return t;
  return t.startsWith("/") ? t : `/${t}`;
}

function initialsFromName(label) {
  const parts = String(label || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  if (parts.length === 1 && parts[0].length) return parts[0].slice(0, 2).toUpperCase();
  return "?";
}

/** Slim navbar above the staff parking map: avatar, name, sign out. */
export default function StaffParkingMapHeader({ user, onSignOut }) {
  const displayName = useMemo(
    () => (user?.full_name && String(user.full_name).trim()) || user?.email || "Staff",
    [user?.full_name, user?.email]
  );
  const avatarSrc = useMemo(() => staffProfileImageUrl(user?.profile_image), [user?.profile_image]);
  const initials = useMemo(() => initialsFromName(displayName), [displayName]);

  return (
    <Box
      component="header"
      sx={{
        flexShrink: 0,
        bgcolor: "#fff",
        borderBottom: `1px solid ${cp.outlineVariant}`,
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={2}
        sx={{
          px: { xs: 1.5, sm: 2 },
          py: 1,
          minHeight: 56,
          maxWidth: "100%",
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1.25} sx={{ minWidth: 0, flex: 1 }}>
          <Avatar
            src={avatarSrc || undefined}
            alt={displayName}
            sx={{
              width: 40,
              height: 40,
              flexShrink: 0,
              fontWeight: 800,
              fontSize: "0.875rem",
              bgcolor: cp.secondary,
              color: "#fff",
              border: `2px solid ${cp.outlineVariant}`,
            }}
          >
            {!avatarSrc ? initials : null}
          </Avatar>
          <Typography variant="subtitle1" fontWeight={700} color={cp.onSurface} noWrap title={user?.email}>
            {displayName}
          </Typography>
        </Stack>
        <Button
          variant="contained"
          size="small"
          color="error"
          startIcon={<LogoutIcon />}
          onClick={onSignOut}
          sx={{ textTransform: "none", flexShrink: 0 }}
        >
          Sign out
        </Button>
      </Stack>
    </Box>
  );
}
