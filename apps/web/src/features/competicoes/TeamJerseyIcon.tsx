"use client";

import * as React from "react";

export interface TeamJerseyIconProps {
  colorHex?: string;
  size?: number;
  className?: string;
}

/**
 * Ícone editorial minimalista de camisa de equipe, com contorno adaptativo
 * para preservar contraste de camisas claras sobre papel (#F4F1E8) e escuras sobre tinta (#10110F).
 */
export function TeamJerseyIcon({
  colorHex = "#124CF0",
  size = 20,
  className,
}: TeamJerseyIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M8.5 4.5 5 6.3 3 10.2l3.1 1.6 1.4-2.3V19.5h9V9.5l1.4 2.3L21 10.2l-2-3.9-3.5-1.8c-.7 1.3-1.9 2-3.5 2s-2.8-.7-3.5-2Z"
        fill={colorHex}
        stroke="var(--color-border-strong)"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
