"use client";

import * as React from "react";
import type { PlaybookVerifiedPhoto } from "@ginga/contracts";

export interface PlaybookHistoricalMediaProps {
  photo: PlaybookVerifiedPhoto | null;
  team: string;
  period: string;
  formation: string;
  compact?: boolean;
}

/**
 * Exibe fotografia histórica local verificada em P&B com ponto focal por foto
 * (preservando rostos) e fallback editorial tipográfico do ano quando a foto
 * estiver pendente ou falhar no carregamento.
 *
 * Troca sincronizada (Fase 7): usa `key={photo.src}` para descartar imediatamente
 * o bitmap anterior e impedir que a foto de outra equipe apareça com o novo treinador.
 */
export function PlaybookHistoricalMedia({
  photo,
  team,
  period,
  formation,
  compact = false,
}: PlaybookHistoricalMediaProps) {
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = React.useState<string | null>(null);
  const imgRef = React.useRef<HTMLImageElement | null>(null);

  const currentSrc = photo?.src ?? null;

  React.useLayoutEffect(() => {
    if (!currentSrc) return;
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoadedSrc(currentSrc);
    }
  }, [currentSrc]);

  const canShowImage = Boolean(photo && failedSrc !== photo.src);

  if (canShowImage && photo) {
    const isReady = loadedSrc === photo.src;
    return (
      <figure className="flex flex-col gap-1.5">
        <div
          className={`relative w-full overflow-hidden rounded-[2px] border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface-elevated)] ${
            compact ? "aspect-[16/10]" : "aspect-[16/10]"
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={photo.src}
            ref={imgRef}
            src={photo.src}
            srcSet={`${photo.srcSm} 480w, ${photo.src} 840w`}
            sizes="(max-width: 767px) 92vw, (max-width: 1100px) 38vw, 310px"
            width={photo.width}
            height={photo.height}
            alt={photo.alt}
            loading="eager"
            decoding="async"
            onLoad={() => setLoadedSrc(photo.src)}
            onError={() => setFailedSrc(photo.src)}
            style={{ objectPosition: photo.focalPoint }}
            className={`h-full w-full object-cover grayscale contrast-[1.06] transition-opacity duration-[var(--duration-micro)] ${
              isReady ? "opacity-100" : "opacity-0"
            }`}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent"
          />
        </div>
        <figcaption className="flex items-center justify-between gap-2 text-[10px] text-[var(--color-text-muted)] leading-tight">
          <span className="truncate" title={photo.caption}>
            {photo.caption}
          </span>
          {photo.license && photo.licenseUrl ? (
            <a
              href={photo.licenseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 font-mono text-[9px] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] underline-offset-2 hover:underline"
              title={photo.author ? `${photo.author} · ${photo.license}` : photo.license}
            >
              {photo.license}
            </a>
          ) : photo.license ? (
            <span className="shrink-0 font-mono text-[9px] text-[var(--color-text-secondary)]">
              {photo.license}
            </span>
          ) : null}
        </figcaption>
      </figure>
    );
  }

  return (
    <div
      data-photo-fallback="typographic"
      className="relative flex w-full aspect-[16/10] flex-col justify-between overflow-hidden rounded-[2px] border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] p-3.5"
    >
      {/* Linhas geométricas discretas de prancheta */}
      <svg
        aria-hidden="true"
        viewBox="0 0 160 100"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
      >
        <g fill="none" stroke="var(--color-border-subtle)" strokeWidth="0.75">
          <rect x="6" y="6" width="148" height="88" />
          <line x1="80" y1="6" x2="80" y2="94" />
          <circle cx="80" cy="50" r="16" />
        </g>
      </svg>

      <div className="relative z-10 flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[var(--tracking-widest)] text-[var(--color-primary-text)] truncate">
          {team}
        </span>
        <span className="font-mono text-[9px] uppercase tracking-wider text-[var(--color-text-muted)] shrink-0">
          Acervo 2D
        </span>
      </div>

      <div className="relative z-10">
        <p className="ginga-condensed text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-text-primary)] tabular-nums leading-none">
          {period}
        </p>
        <p className="mt-1 text-[11px] text-[var(--color-text-secondary)] truncate">
          {formation}
        </p>
      </div>
    </div>
  );
}
