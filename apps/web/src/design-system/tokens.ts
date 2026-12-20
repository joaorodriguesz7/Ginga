export const GINGA_COLORS = {
  background: {
    canvas: "#0B0E14",
    surface: "#131822",
    elevated: "#19202D",
    hover: "#1E2737",
    active: "#242F42",
  },
  brand: {
    telemetryBlue: "#2F6BFF",
    telemetryBlueHover: "#447CFF",
    telemetryBlueActive: "#2258E0",
    telemetryBlueText: "#93B4FF",
    accentCyan: "#00D1FF",
  },
  semantic: {
    success: "#10B981",
    warning: "#F59E0B",
    error: "#EF4444",
    axis: "#64748B",
  },
  text: {
    primary: "#F1F5F9",
    secondary: "#94A3B8",
    muted: "#8296B0",
    disabled: "#64748B",
  },
  tactical: {
    turfDark: "#0F231A",
    turfLight: "#132C21",
    teamHome: "#2F6BFF",
    teamAway: "#E2E8F0",
    referee: "#F59E0B",
    goalkeeper: "#EF4444",
    simulation: "#00D1FF",
  },
} as const;

export const GINGA_SPACING = {
  1: "4px",
  2: "8px",
  3: "12px",
  4: "16px",
  5: "20px",
  6: "24px",
  8: "32px",
  10: "40px",
  12: "48px",
  16: "64px",
} as const;

export const GINGA_BREAKPOINTS = {
  xs: 320,
  sm: 360,
  mobile: 390,
  mobileLg: 430,
  tablet: 768,
  laptop: 1024,
  desktop: 1280,
  wide: 1440,
  fullHd: 1920,
} as const;

export const GINGA_MOTION_DURATIONS_MS = {
  instant: 100,
  micro: 180,
  component: 260,
  context: 400,
} as const;
