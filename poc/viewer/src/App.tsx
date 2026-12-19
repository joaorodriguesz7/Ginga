import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CameraPreset, TacticalScene } from './components/TacticalScene';
import { GingaVisionArtifact, isValidArtifact } from './types/contract';

interface BuiltinDataset {
  id: string;
  label: string;
  jsonUrl: string;
  videoUrl: string;
}

const BUILTIN_DATASETS: BuiltinDataset[] = [
  {
    id: 'clip01_assisted',
    label: 'Clipe 01 — Calibração assistida (10,3s contínuo)',
    jsonUrl: '/data/clip01_assisted.json',
    videoUrl: '/video/clip01_cru_pal_play1.mp4',
  },
  {
    id: 'clip01_dynamic',
    label: 'Clipe 01 — Calibração dinâmica pura (1 âncora)',
    jsonUrl: '/data/clip01_dynamic.json',
    videoUrl: '/video/clip01_cru_pal_play1.mp4',
  },
  {
    id: 'clip02_assisted',
    label: 'Clipe 02 — Lance 2 assistido (5,2s contínuo)',
    jsonUrl: '/data/clip02_assisted.json',
    videoUrl: '/video/clip02_cru_pal_play2.mp4',
  },
  {
    id: 'clip03_with_cut',
    label: 'Clipe 03 — Corte real de câmera (invalidação)',
    jsonUrl: '/data/clip03_with_cut.json',
    videoUrl: '/video/clip03_cru_pal_with_cut.mp4',
  },
];

const SPEEDS = [0.25, 0.5, 1, 1.5, 2];

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
}

function statusColor(status: string): string {
  if (status === 'valid') return '#10B981';
  if (status === 'degraded') return '#F59E0B';
  return '#EF4444';
}

export function App() {
  const [selectedId, setSelectedId] = useState<string>(BUILTIN_DATASETS[0].id);
  const [artifact, setArtifact] = useState<GingaVisionArtifact | null>(null);
  const [videoUrl, setVideoUrl] = useState<string>(BUILTIN_DATASETS[0].videoUrl);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [frameIndex, setFrameIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showTrails, setShowTrails] = useState<boolean>(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('broadcast');
  const [presetTrigger, setPresetTrigger] = useState<number>(0);

  const [viewerFps, setViewerFps] = useState<number>(0);
  const [syncErrorMs, setSyncErrorMs] = useState<number>(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const loadBuiltin = useCallback(async (id: string) => {
    const ds = BUILTIN_DATASETS.find((d) => d.id === id);
    if (!ds) return;
    setSelectedId(id);
    setLoadError(null);
    setIsPlaying(false);
    setFrameIndex(0);
    setVideoUrl(ds.videoUrl);
    try {
      const resp = await fetch(ds.jsonUrl);
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status} ao carregar ${ds.jsonUrl}`);
      }
      const parsed: unknown = await resp.json();
      if (!isValidArtifact(parsed)) {
        throw new Error('JSON não respeita o contrato GingaVisionArtifact v1.0.0.');
      }
      setArtifact(parsed);
    } catch (err) {
      setArtifact(null);
      setLoadError(
        err instanceof Error
          ? `${err.message}. Execute o pipeline em poc/vision ou carregue um JSON/MP4 manualmente.`
          : 'Erro desconhecido ao carregar artefato.'
      );
    }
  }, []);

  useEffect(() => {
    void loadBuiltin(BUILTIN_DATASETS[0].id);
  }, [loadBuiltin]);

  // Sincronização contínua vídeo HTML5 -> cena 3D (com medição real do erro em ms)
  useEffect(() => {
    if (!artifact || !videoRef.current) return;
    let rafId = 0;
    const fps = artifact.video.fps || 30;
    const maxIdx = Math.max(0, artifact.frames.length - 1);

    const tick = () => {
      const vid = videoRef.current;
      if (vid && !vid.paused) {
        const tMs = vid.currentTime * 1000;
        const idx = Math.max(0, Math.min(maxIdx, Math.round((vid.currentTime) * fps)));
        setFrameIndex(idx);
        const frameTs = artifact.frames[idx]?.timestamp_ms ?? tMs;
        setSyncErrorMs(Math.round(Math.abs(tMs - frameTs) * 10) / 10);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [artifact]);

  const seekToFrame = useCallback(
    (nextIdx: number) => {
      if (!artifact) return;
      const clamped = Math.max(0, Math.min(artifact.frames.length - 1, nextIdx));
      setFrameIndex(clamped);
      const vid = videoRef.current;
      if (vid) {
        const targetSec = (artifact.frames[clamped]?.timestamp_ms ?? 0) / 1000;
        vid.currentTime = targetSec;
        setSyncErrorMs(Math.round(Math.abs(vid.currentTime * 1000 - targetSec * 1000) * 10) / 10);
      }
    },
    [artifact]
  );

  const togglePlay = useCallback(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.playbackRate = playbackRate;
      void vid.play();
      setIsPlaying(true);
    } else {
      vid.pause();
      setIsPlaying(false);
    }
  }, [playbackRate]);

  const changeSpeed = useCallback((rate: number) => {
    setPlaybackRate(rate);
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
  }, []);

  const handleJsonUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result));
        if (!isValidArtifact(parsed)) {
          throw new Error('Arquivo JSON inválido para o contrato v1.0.0.');
        }
        setArtifact(parsed);
        setFrameIndex(0);
        setLoadError(null);
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Falha ao ler JSON.');
      }
    };
    reader.readAsText(file);
  };

  const handleVideoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVideoUrl(URL.createObjectURL(file));
  };

  const currentFrame = artifact?.frames[frameIndex];
  const totalFrames = artifact?.frames.length ?? 0;

  const frameCounts = useMemo(() => {
    if (!currentFrame) {
      return { observed: 0, estimated: 0, corrected: 0, unavailable: 0, missing: 0 };
    }
    let observed = 0;
    let estimated = 0;
    let corrected = 0;
    let unavailable = 0;
    for (const p of currentFrame.players) {
      if (p.position_source === 'observed') observed += 1;
      else if (p.position_source === 'estimated') estimated += 1;
      else if (p.position_source === 'manually_corrected') corrected += 1;
      else unavailable += 1;
    }
    return {
      observed,
      estimated,
      corrected,
      unavailable,
      missing: currentFrame.missing_observations.length,
    };
  }, [currentFrame]);

  return (
    <div className="app-shell">
      {/* Barra superior */}
      <header className="topbar">
        <div className="brand">
          <span className="brand-name">GINGA VISION</span>
          <span className="brand-tag">FASE 0 · PoC 3D</span>
        </div>

        <div className="topbar-controls">
          <select
            aria-label="Selecionar clipe processado"
            className="select-input"
            value={selectedId}
            onChange={(e) => void loadBuiltin(e.target.value)}
          >
            {BUILTIN_DATASETS.map((ds) => (
              <option key={ds.id} value={ds.id}>
                {ds.label}
              </option>
            ))}
          </select>

          <label className="btn">
            Carregar JSON
            <input type="file" accept=".json" hidden onChange={handleJsonUpload} />
          </label>

          <label className="btn">
            Carregar MP4
            <input type="file" accept="video/mp4,video/quicktime" hidden onChange={handleVideoUpload} />
          </label>
        </div>
      </header>

      {/* Área principal: Cena 3D + Painel de Vídeo & Telemetria */}
      <main className="workspace-grid">
        <section className="stage-3d">
          <div className="stage-hud-top">
            <div className="hud-pill-group">
              <span className="hud-pill">
                <span
                  className="status-dot"
                  style={{ background: statusColor(currentFrame?.calibration.status ?? 'unavailable') }}
                />
                CAL: <strong>{(currentFrame?.calibration.status ?? 'N/D').toUpperCase()}</strong>
              </span>
              <span className="hud-pill">
                FPS 3D: <strong>{viewerFps}</strong>
              </span>
              <span className="hud-pill">
                SYNC Δ: <strong>{syncErrorMs.toFixed(1)} ms</strong>
              </span>
              <span className="hud-pill">
                SCHEMA: <strong>v{artifact?.schema_version ?? '—'}</strong>
              </span>
            </div>

            <div className="hud-pill-group">
              {(
                [
                  ['broadcast', 'Câmera TV'],
                  ['tactical_top', 'Tática Top'],
                  ['left_area', 'Área Esq.'],
                ] as const
              ).map(([preset, label]) => (
                <button
                  key={preset}
                  className={`btn ${cameraPreset === preset ? 'btn-active' : ''}`}
                  onClick={() => {
                    setCameraPreset(preset);
                    setPresetTrigger((n) => n + 1);
                  }}
                >
                  {label}
                </button>
              ))}
              <button
                className={`btn ${showTrails ? 'btn-active' : ''}`}
                onClick={() => setShowTrails((v) => !v)}
              >
                Trajetórias
              </button>
              <button
                className={`btn ${showLabels ? 'btn-active' : ''}`}
                onClick={() => setShowLabels((v) => !v)}
              >
                IDs
              </button>
            </div>
          </div>

          <TacticalScene
            artifact={artifact}
            frameIndex={frameIndex}
            cameraPreset={cameraPreset}
            presetTrigger={presetTrigger}
            showLabels={showLabels}
            showTrails={showTrails}
            trailWindowFrames={45}
            onFps={setViewerFps}
          />

          {loadError && <div className="status-banner">{loadError}</div>}

          {!loadError && currentFrame?.calibration.status === 'unavailable' && (
            <div className="status-banner">
              LOCALIZAÇÃO ESPACIAL INDISPONÍVEL — {currentFrame.calibration.failure_reason ?? 'sem calibração ativa'} (dados não simulados)
            </div>
          )}

          {!loadError && currentFrame?.calibration.status === 'degraded' && (
            <div className="status-banner degraded">
              CALIBRAÇÃO DEGRADADA — posições exibidas como estimadas ({currentFrame.calibration.failure_reason})
            </div>
          )}
        </section>

        <aside className="side-panel">
          <div className="video-box">
            <div className="video-header">
              <span>Transmissão Original Sincronizada</span>
              <span className="mono-note">{artifact?.video.source_filename ?? '—'}</span>
            </div>
            <video
              ref={videoRef}
              className="video-element"
              src={videoUrl}
              muted
              playsInline
              onEnded={() => setIsPlaying(false)}
              onPause={() => setIsPlaying(false)}
              onPlay={() => setIsPlaying(true)}
            />
          </div>

          <div className="panel-section">
            <h2 className="section-title">Telemetria do Frame Atual</h2>
            <div className="metric-grid">
              <div className="metric-card">
                <div className="metric-label">Observados (valid)</div>
                <div className="metric-value">{frameCounts.observed}</div>
              </div>
              <div className="metric-card">
                <div className="metric-label">Estimados (degraded)</div>
                <div className="metric-value">{frameCounts.estimated}</div>
              </div>
              <div className="metric-card">
                <div className="metric-label">Indisponíveis</div>
                <div className="metric-value">{frameCounts.unavailable}</div>
              </div>
              <div className="metric-card">
                <div className="metric-label">Ausentes recentes</div>
                <div className="metric-value">{frameCounts.missing}</div>
              </div>
            </div>
          </div>

          <div className="panel-section">
            <h2 className="section-title">Equipes (Uniformes Detectados)</h2>
            <div className="team-list">
              {(artifact?.teams ?? []).map((team) => (
                <div key={team.team_id} className="team-row">
                  <div className="team-left">
                    <span className="swatch" style={{ background: team.display_color_hex }} />
                    <span>{team.label}</span>
                  </div>
                  <span className="mono-note">{team.sample_count} trks</span>
                </div>
              ))}
            </div>
          </div>

          <div className="panel-section">
            <h2 className="section-title">Pipeline e Modelos</h2>
            {artifact ? (
              <div className="mono-note">
                Detector: {artifact.models.detector_name} ({artifact.models.detector_variant})<br />
                Backend: {artifact.models.detector_backend}<br />
                Tracker: {artifact.models.tracker_name} v{artifact.models.tracker_version}<br />
                Calibração: {currentFrame?.calibration.method ?? '—'}
                {currentFrame?.calibration.inlier_count != null
                  ? ` (${currentFrame.calibration.inlier_count} inliers)`
                  : ''}
                <br />
                Resolução: {artifact.video.width}×{artifact.video.height} @ {artifact.video.fps} fps
              </div>
            ) : (
              <div className="mono-note">Aguardando artefato v1.0.0.</div>
            )}
          </div>

          <div className="panel-section">
            <h2 className="section-title">Escopo da Reconstrução</h2>
            <p className="disclaimer">
              As posições exibidas provêm exclusivamente do processamento real do vídeo sobre o plano do campo
              (105 m × 68 m). Jogadores fora do enquadramento, ocluídos ou em segmentos sem calibração válida
              não são simulados nem interpolados artificialmente.
            </p>
          </div>
        </aside>
      </main>

      {/* Dock de timeline e controles */}
      <footer className="timeline-dock">
        <div className="transport-row">
          <div className="transport-left">
            <button className="btn btn-primary" onClick={togglePlay} disabled={!artifact}>
              {isPlaying ? 'Pausar' : 'Reproduzir'}
            </button>
            <button className="btn" onClick={() => seekToFrame(frameIndex - 1)} disabled={!artifact}>
              -1f
            </button>
            <button className="btn" onClick={() => seekToFrame(frameIndex + 1)} disabled={!artifact}>
              +1f
            </button>
            <span className="timecode">
              {formatTime((currentFrame?.timestamp_ms ?? 0) / 1000)} / {formatTime(artifact?.video.duration_s ?? 0)} · F
              {String(frameIndex).padStart(3, '0')}/{Math.max(0, totalFrames - 1)}
            </span>
          </div>

          <div className="transport-right">
            <span className="mono-note">Velocidade:</span>
            {SPEEDS.map((spd) => (
              <button
                key={spd}
                className={`btn ${playbackRate === spd ? 'btn-active' : ''}`}
                onClick={() => changeSpeed(spd)}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>

        <div className="timeline-track-wrap">
          <div className="calib-segment-bar" title="Segmentos de estado de calibração">
            {(artifact?.calibration_segments ?? []).map((seg, i) => (
              <div
                key={i}
                style={{
                  width: `${(seg.frame_count / Math.max(1, totalFrames)) * 100}%`,
                  background: statusColor(seg.status),
                }}
                title={`Frames ${seg.start_frame}–${seg.end_frame}: ${seg.status} ${seg.reason ?? ''}`}
              />
            ))}
          </div>
          <input
            aria-label="Linha do tempo da partida"
            className="scrubber"
            type="range"
            min={0}
            max={Math.max(0, totalFrames - 1)}
            value={frameIndex}
            onChange={(e) => seekToFrame(Number(e.target.value))}
          />
        </div>
      </footer>
    </div>
  );
}
