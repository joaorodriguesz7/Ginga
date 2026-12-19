import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { GingaVisionArtifact } from '../types/contract';
import { Pitch3D } from './Pitch3D';
import { Players3D } from './Players3D';

export type CameraPreset = 'broadcast' | 'tactical_top' | 'left_area' | 'free';

const PRESET_VIEWS: Record<
  Exclude<CameraPreset, 'free'>,
  { position: [number, number, number]; target: [number, number, number] }
> = {
  broadcast: { position: [-8, 36, 56], target: [-14, 0, 0] },
  tactical_top: { position: [0, 88, 0.1], target: [0, 0, 0] },
  left_area: { position: [-28, 22, 34], target: [-36, 0, 0] },
};

function FpsMonitor({ onFps }: { onFps: (fps: number) => void }) {
  const framesRef = useRef(0);
  const lastRef = useRef(performance.now());

  useFrame(() => {
    framesRef.current += 1;
    const now = performance.now();
    const dt = now - lastRef.current;
    if (dt >= 500) {
      onFps(Math.round((framesRef.current * 1000) / dt));
      framesRef.current = 0;
      lastRef.current = now;
    }
  });

  return null;
}

function CameraController({
  preset,
  presetTrigger,
}: {
  preset: CameraPreset;
  presetTrigger: number;
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();

  useEffect(() => {
    if (preset === 'free') return;
    const cfg = PRESET_VIEWS[preset];
    camera.position.set(...cfg.position);
    if (controlsRef.current) {
      controlsRef.current.target.set(...cfg.target);
      controlsRef.current.update();
    }
  }, [camera, preset, presetTrigger]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2 - 0.04}
      minDistance={12}
      maxDistance={150}
    />
  );
}

interface TacticalSceneProps {
  artifact: GingaVisionArtifact | null;
  frameIndex: number;
  cameraPreset: CameraPreset;
  presetTrigger: number;
  showLabels: boolean;
  showTrails: boolean;
  trailWindowFrames: number;
  onFps: (fps: number) => void;
}

export function TacticalScene({
  artifact,
  frameIndex,
  cameraPreset,
  presetTrigger,
  showLabels,
  showTrails,
  trailWindowFrames,
  onFps,
}: TacticalSceneProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [-8, 36, 56], fov: 42, near: 0.5, far: 400 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <color attach="background" args={['#0B0E14']} />
      <fog attach="fog" args={['#0B0E14', 110, 240]} />

      <ambientLight intensity={0.68} />
      <directionalLight
        position={[35, 65, 40]}
        intensity={1.15}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight position={[-40, 35, -35]} intensity={0.35} color="#93C5FD" />

      <Pitch3D
        lengthM={artifact?.pitch.length_m ?? 105}
        widthM={artifact?.pitch.width_m ?? 68}
      />

      {artifact && (
        <Players3D
          artifact={artifact}
          frameIndex={frameIndex}
          showLabels={showLabels}
          showTrails={showTrails}
          trailWindowFrames={trailWindowFrames}
        />
      )}

      <CameraController preset={cameraPreset} presetTrigger={presetTrigger} />
      <FpsMonitor onFps={onFps} />
    </Canvas>
  );
}
