import { useMemo } from 'react';
import { Html, Line } from '@react-three/drei';
import { FrameObservation, GingaVisionArtifact, PlayerObservation } from '../types/contract';
import { pitchToWorld } from './Pitch3D';

interface Players3DProps {
  artifact: GingaVisionArtifact;
  frameIndex: number;
  showLabels: boolean;
  showTrails: boolean;
  trailWindowFrames: number;
}

const DEFAULT_TEAM_COLORS: Record<string, string> = {
  team_a: '#3B82F6',
  team_b: '#F8FAFC',
  referee: '#F59E0B',
  goalkeeper: '#EF4444',
  unknown: '#94A3B8',
};

function PlayerMarker({
  player,
  color,
  lengthM,
  widthM,
  showLabel,
}: {
  player: PlayerObservation;
  color: string;
  lengthM: number;
  widthM: number;
  showLabel: boolean;
}) {
  if (!player.position_pitch_m || player.position_source === 'unavailable') {
    return null;
  }

  const [wx, , wz] = pitchToWorld(player.position_pitch_m.x, player.position_pitch_m.y, lengthM, widthM);
  const isEstimated = player.position_source === 'estimated';
  const isCorrected = player.position_source === 'manually_corrected';
  const ringColor = isCorrected ? '#10B981' : isEstimated ? '#F59E0B' : '#3B82F6';
  const shortId = player.track_id.replace('trk_', '#');

  return (
    <group position={[wx, 0, wz]}>
      {/* Disco base no plano do campo indicando fonte da posição */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <ringGeometry args={[0.42, 0.62, 24]} />
        <meshBasicMaterial color={ringColor} transparent opacity={isEstimated ? 0.65 : 0.9} />
      </mesh>

      {/* Marcador estilizado do jogador (não alega pose corporal 3D) */}
      <mesh position={[0, 0.88, 0]} castShadow>
        <capsuleGeometry args={[0.32, 0.92, 6, 12]} />
        <meshStandardMaterial
          color={color}
          roughness={0.45}
          metalness={0.12}
          transparent={isEstimated}
          opacity={isEstimated ? 0.72 : 1.0}
        />
      </mesh>

      {/* Cabeça estilizada */}
      <mesh position={[0, 1.72, 0]}>
        <sphereGeometry args={[0.24, 12, 12]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.6} />
      </mesh>

      {showLabel && (
        <Html position={[0, 2.35, 0]} center distanceFactor={45} style={{ pointerEvents: 'none' }}>
          <div
            style={{
              background: 'rgba(11, 14, 20, 0.85)',
              color: '#E2E8F0',
              border: `1px solid ${ringColor}`,
              borderRadius: '4px',
              padding: '1px 5px',
              fontSize: '10px',
              fontFamily: 'IBM Plex Mono, monospace',
              whiteSpace: 'nowrap',
            }}
          >
            {shortId}
            {isEstimated ? ' ~' : ''}
          </div>
        </Html>
      )}
    </group>
  );
}

export function Players3D({
  artifact,
  frameIndex,
  showLabels,
  showTrails,
  trailWindowFrames,
}: Players3DProps) {
  const lengthM = artifact.pitch.length_m;
  const widthM = artifact.pitch.width_m;

  const teamColorMap = useMemo(() => {
    const map: Record<string, string> = { ...DEFAULT_TEAM_COLORS };
    for (const t of artifact.teams) {
      map[t.team_id] = t.display_color_hex;
    }
    return map;
  }, [artifact.teams]);

  const currentFrame: FrameObservation | undefined = artifact.frames[frameIndex];

  // Trajetórias reais por track_id, quebradas em segmentos contíguos sempre que houver lacuna/indisponibilidade
  const trailSegments = useMemo(() => {
    if (!showTrails || !currentFrame || currentFrame.calibration.status === 'unavailable') {
      return [];
    }
    const startIdx = Math.max(0, frameIndex - trailWindowFrames);
    const activeIds = new Set(
      currentFrame.players
        .filter((p) => p.position_pitch_m !== null && p.position_source !== 'unavailable')
        .map((p) => p.track_id)
    );

    const perTrack = new Map<string, { color: string; segments: [number, number, number][][] }>();
    const lastFrameSeen = new Map<string, number>();

    for (let i = startIdx; i <= frameIndex; i++) {
      const f = artifact.frames[i];
      if (!f || f.calibration.status === 'unavailable') continue;
      for (const p of f.players) {
        if (!activeIds.has(p.track_id)) continue;
        if (!p.position_pitch_m || p.position_source === 'unavailable') continue;

        const [wx, , wz] = pitchToWorld(p.position_pitch_m.x, p.position_pitch_m.y, lengthM, widthM);
        const pt: [number, number, number] = [wx, 0.08, wz];

        let entry = perTrack.get(p.track_id);
        if (!entry) {
          entry = { color: teamColorMap[p.team_id] ?? '#94A3B8', segments: [] };
          perTrack.set(p.track_id, entry);
        }

        const prevF = lastFrameSeen.get(p.track_id);
        // Só conectar pontos contíguos (sem pular mais de 3 frames — não inventa trajetória em oclusões!)
        if (prevF === undefined || i - prevF > 3 || entry.segments.length === 0) {
          entry.segments.push([pt]);
        } else {
          entry.segments[entry.segments.length - 1].push(pt);
        }
        lastFrameSeen.set(p.track_id, i);
      }
    }

    const flat: { key: string; color: string; points: [number, number, number][] }[] = [];
    perTrack.forEach((entry, tid) => {
      entry.segments.forEach((seg, segIdx) => {
        if (seg.length >= 2) {
          flat.push({ key: `${tid}_${segIdx}`, color: entry.color, points: seg });
        }
      });
    });
    return flat;
  }, [artifact.frames, currentFrame, frameIndex, lengthM, showTrails, teamColorMap, trailWindowFrames, widthM]);

  if (!currentFrame || currentFrame.calibration.status === 'unavailable') {
    return null;
  }

  const ball = currentFrame.ball;
  const ballPos =
    ball && ball.position_pitch_m && ball.position_source !== 'unavailable'
      ? pitchToWorld(ball.position_pitch_m.x, ball.position_pitch_m.y, lengthM, widthM)
      : null;

  return (
    <group>
      {/* Trajetórias observadas reais */}
      {trailSegments.map((seg) => (
        <Line
          key={seg.key}
          points={seg.points}
          color={seg.color}
          lineWidth={2}
          transparent
          opacity={0.55}
        />
      ))}

      {/* Jogadores observados / estimados / corrigidos */}
      {currentFrame.players.map((p) => (
        <PlayerMarker
          key={p.track_id}
          player={p}
          color={teamColorMap[p.team_id] ?? '#94A3B8'}
          lengthM={lengthM}
          widthM={widthM}
          showLabel={showLabels}
        />
      ))}

      {/* Bola apenas quando efetivamente observada dentro do campo */}
      {ballPos && (
        <mesh position={[ballPos[0], 0.24, ballPos[2]]} castShadow>
          <sphereGeometry args={[0.22, 16, 16]} />
          <meshStandardMaterial color="#FACC15" emissive="#FACC15" emissiveIntensity={0.35} roughness={0.3} />
        </mesh>
      )}
    </group>
  );
}
