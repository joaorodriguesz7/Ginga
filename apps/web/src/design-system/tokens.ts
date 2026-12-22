export const GINGA_COLORS = {
  background: {
    canvas: "#F4F1E8",
    surface: "#FCFAF3",
    elevated: "#FFFEF9",
    hover: "#EBE8DD",
    active: "#E3E0D5",
  },
  brand: {
    telemetryBlue: "#124CF0",
    telemetryBlueHover: "#0E3EC7",
    telemetryBlueActive: "#1038AB",
    telemetryBlueText: "#0C3DC3",
    accentCyan: "#075E72",
  },
  semantic: {
    success: "#105F42",
    warning: "#824500",
    error: "#A52127",
    axis: "#777970",
  },
  text: {
    primary: "#121412",
    secondary: "#41443E",
    muted: "#595C54",
    disabled: "#76786E",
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

export const GINGA_DARK_COLORS = {
  background: {
    canvas: "#10110F",
    surface: "#191B18",
    elevated: "#222520",
    hover: "#282C25",
    active: "#30342D",
  },
  brand: {
    telemetryBlue: "#2155E8",
    telemetryBlueHover: "#1749D3",
    telemetryBlueActive: "#143DB7",
    telemetryBlueText: "#A1BDFF",
    accentCyan: "#83DAE9",
  },
  semantic: {
    success: "#80DDB2",
    warning: "#FFD27B",
    error: "#FFA6A5",
    axis: "#878F80",
  },
  text: {
    primary: "#F4F1E8",
    secondary: "#D3D4CA",
    muted: "#AFB3A8",
    disabled: "#858A7D",
  },
  tactical: GINGA_COLORS.tactical,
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
