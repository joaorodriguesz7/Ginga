import { cn } from "@/lib/cn";

export interface GingaMarkProps {
  className?: string;
  size?: number;
  title?: string;
}

/**
 * Símbolo oficial aprovado: 03 — Tactical Field.
 * Reproduz fielmente a geometria do conceito aprovado:
 * - Moldura arredondada do campo em Telemetry Blue (#2F6BFF)
 * - Linha divisória central e círculo central
 * - Dois nós táticos sólidos em diagonal conectados por trajetória tracejada
 */
export function GingaMark({
  className,
  size = 32,
  title = "GINGA — 03 Tactical Field",
}: GingaMarkProps) {
  const height = Math.round((size * 64) / 96);
  return (
    <svg
      width={size}
      height={height}
      viewBox="0 0 96 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      role="img"
      aria-label={title}
    >
      {/* Contorno externo do campo (cantos arredondados) */}
      <rect
        x="4"
        y="4"
        width="88"
        height="56"
        rx="14"
        stroke="currentColor"
        strokeWidth="5.2"
      />
      {/* Linha central vertical */}
      <line
        x1="48"
        y1="5"
        x2="48"
        y2="59"
        stroke="currentColor"
        strokeWidth="3.6"
      />
      {/* Círculo central */}
      <circle
        cx="48"
        cy="32"
        r="11.5"
        stroke="currentColor"
        strokeWidth="3.6"
      />
      {/* Linha tracejada diagonal conectando os dois nós táticos */}
      <line
        x1="26"
        y1="19"
        x2="70"
        y2="45"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeDasharray="4.5 6.5"
      />
      {/* Nó tático superior esquerdo */}
      <circle cx="25" cy="18.5" r="5.5" fill="currentColor" />
      {/* Nó tático inferior direito */}
      <circle cx="71" cy="45.5" r="5.5" fill="currentColor" />
    </svg>
  );
}

export interface GingaLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
}

const SIZE_MAP = {
  sm: { mark: 30, text: "text-base", gap: "gap-2.5" },
  md: { mark: 38, text: "text-xl", gap: "gap-3" },
  lg: { mark: 52, text: "text-3xl", gap: "gap-3.5" },
} as const;

export function GingaLogo({
  className,
  size = "md",
  showTagline = false,
}: GingaLogoProps) {
  const cfg = SIZE_MAP[size];
  return (
    <div className={cn("inline-flex items-center", cfg.gap, className)}>
      <GingaMark size={cfg.mark} className="text-[var(--color-primary)]" />
      <div className="flex flex-col">
        <span
          className={cn(
            "font-display font-bold tracking-[0.1em] text-[var(--color-text-primary)] leading-none",
            cfg.text
          )}
        >
          GINGA
        </span>
        {showTagline && (
          <span className="mt-1 text-xs text-[var(--color-text-secondary)]">
            Da várzea à prancheta
          </span>
        )}
      </div>
    </div>
  );
}
