"use client";

import * as React from "react";
import { cn } from "@/lib/cn";

export interface CoverSvgProps {
  className?: string;
}

/**
 * Letreiro vetorial monumental "GINGA" fiel ao kit oficial (`ginga.svg`).
 * Mantém IDs isolados por instância via `useId()` e fica `aria-hidden="true"`
 * pois o `<h1>` semântico da página carrega o título acessível completo.
 */
export function CoverWordmark({ className }: CoverSvgProps) {
  const markGId = React.useId();

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 738 200"
      aria-hidden="true"
      focusable="false"
      className={cn("block h-auto w-full select-none", className)}
    >
      <defs>
        <path
          id={markGId}
          d="M153 67H95V51C95 39 91 36 79 36C66 36 63 42 63 54V146C63 159 68 164 80 164Q99 164 99 145V125H78V88H155V196H118L112 180Q99 200 66 200C22 200 2 179 2 136V68C2 21 26 0 80 0C129 0 153 19 153 55Z"
        />
      </defs>
      <g fill="currentColor">
        <use href={`#${markGId}`} />
        <path d="M162 4H222V196H162Z" />
        <path d="M229 4H287L335 103 331 4H384V196H326L279 100 282 196H229Z" />
        <use href={`#${markGId}`} x="389" />
        <path
          fillRule="evenodd"
          d="M546 196 590 4H684L735 196H671L665 164H613L608 196ZM620 129H658L638 35Z"
        />
      </g>
    </svg>
  );
}

/**
 * Selo circular azul "FUTEBOL BRASILEIRO ✦ GINGA ✦" fiel a `selo.svg`.
 * Montado exclusivamente em desktop com `pointer: fine`.
 */
export function CoverSeal({ className }: CoverSvgProps) {
  const roundPathId = React.useId();

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 110 110"
      aria-hidden="true"
      focusable="false"
      className={cn("block h-full w-full select-none", className)}
    >
      <defs>
        <path
          id={roundPathId}
          d="M55 55m-39 0a39 39 0 1 1 78 0a39 39 0 1 1-78 0"
        />
      </defs>
      <circle cx="55" cy="55" r="54" fill="currentColor" />
      <g>
        <text
          fill="#fffbed"
          fontSize="10.6"
          fontFamily="var(--font-sans), Inter, sans-serif"
          fontWeight="700"
          letterSpacing="1.1"
        >
          <textPath href={`#${roundPathId}`} textLength="243" lengthAdjust="spacing">
            {"FUTEBOL BRASILEIRO ✦ GINGA ✦ "}
          </textPath>
        </text>
      </g>
      <g fill="#fffbed">
        <circle cx="55" cy="55" r="28" />
      </g>
      <g fill="currentColor" stroke="currentColor" strokeWidth="1.8">
        <path d="M55 43 67 51 62 65H48L43 51Z M55 28l8 4-8 4-8-4Z M29 46l6-2 1 9-7 4ZM81 46l-6-2-1 9 7 4ZM37 74l2-6 10 5-1 7ZM73 74l-2-6-10 5 1 7Z" />
        <path
          d="M55 31V44M34 48 45 52M76 48 66 52M42 72 49 64M68 72 61 64"
          fill="none"
        />
      </g>
    </svg>
  );
}

/**
 * Risco manual azul sob "Da várzea".
 * Usa `pathLength={1}` para permitir animação de 1 traço na abertura desktop.
 */
export function CoverScribble({ className }: CoverSvgProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 168 18"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={cn("cover-scribble block h-auto w-full select-none", className)}
    >
      <path
        className="cover-scribble-main"
        d="M4 11.8C44 5.4 108 4.1 164 8.2"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        pathLength={1}
      />
      <path
        className="cover-scribble-echo"
        d="M56 14.4C92 10.6 128 9.8 159 11.4"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        pathLength={1}
      />
    </svg>
  );
}

/**
 * Bandeira do Brasil geométrica minimalista para o rodapé editorial da capa.
 */
export function CoverBrazilFlag({ className }: CoverSvgProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 16"
      width="20"
      height="14"
      aria-hidden="true"
      focusable="false"
      className={cn("block shrink-0 rounded-[1.5px]", className)}
    >
      <rect width="24" height="16" fill="#009C3B" />
      <polygon points="12,2.1 21.6,8 12,13.9 2.4,8" fill="#FFDF00" />
      <circle cx="12" cy="8" r="3.4" fill="#002776" />
      <path
        d="M9.1 7.4C10.9 6.8 13.2 7.2 14.9 8.4"
        stroke="#FFFFFF"
        strokeWidth="0.7"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

/**
 * Ícone editorial do alternador Índice (3 linhas horizontais) ↔ Galeria (3 barras verticais).
 */
export function CoverViewToggleIcon({
  mode,
  className,
}: {
  mode: "gallery" | "index";
  className?: string;
}) {
  if (mode === "index") {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 18 14"
        width="16"
        height="13"
        fill="none"
        aria-hidden="true"
        focusable="false"
        className={cn("shrink-0", className)}
      >
        <line x1="3" y1="2" x2="3" y2="12" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        <line x1="9" y1="1.2" x2="9" y2="12.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        <line x1="15" y1="2" x2="15" y2="12" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 18 14"
      width="16"
      height="13"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={cn("shrink-0", className)}
    >
      <line x1="1.5" y1="2.2" x2="16.5" y2="2.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <line x1="1.5" y1="7" x2="16.5" y2="7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <line x1="1.5" y1="11.8" x2="16.5" y2="11.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Seta diagonal editorial `↗` consistente em toda a capa.
 */
export function CoverDiagonalArrow({ className }: CoverSvgProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={cn("shrink-0", className)}
    >
      <path
        d="M4.5 11.5L11.5 4.5M5.5 4.5H11.5V10.5"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
