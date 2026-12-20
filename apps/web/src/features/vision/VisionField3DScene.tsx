"use client";

import * as React from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type {
  CalibrationStatus,
  Point2D,
  SupportBoundsMeters,
  TeamId,
} from "@ginga/contracts";
import type {
  TacticalFieldActorItem,
  TacticalFieldBallItem,
  TacticalFieldPassItem,
} from "./VisionField2DFallback";

export type FieldCameraPreset = "orbital" | "top" | "sideline" | "focused";

export interface VisionField3DSceneProps {
  actors: readonly TacticalFieldActorItem[];
  passes?: readonly TacticalFieldPassItem[];
  activeBall?: TacticalFieldBallItem | null;
  selectedActorId: string | null;
  secondaryActorId?: string | null;
  onSelectActor: (id: string) => void;
  cameraPreset: FieldCameraPreset;
  cameraResetNonce: number;
  interactionMode?: "select" | "move_actor" | "add_waypoint" | "add_pass";
  onPitchClick?: (pitchM: Point2D) => void;
  onDragActor?: (actorId: string, pitchM: Point2D) => void;
  supportBoundsM?: SupportBoundsMeters | null;
  calibrationStatus?: CalibrationStatus;
  compareShowOrigins?: boolean;
  measuredDistanceM?: number | null;
  isSimulation?: boolean;
  reducedMotion?: boolean;
  onWebGLUnavailable: (reason: string) => void;
}

const PITCH_L = 105;
const PITCH_W = 68;
const HALF_L = PITCH_L / 2;
const HALF_W = PITCH_W / 2;

const TEAM_HEX: Record<TeamId, string> = {
  team_a: "#2F6BFF",
  team_b: "#F59E0B",
  goalkeeper: "#10B981",
  referee: "#E2E8F0",
  unknown: "#94A3B8",
};

/**
 * Converte coordenadas do modelo explícito FIFA 105 × 68 m (`origin: "top_left"`)
 * para o espaço 3D centrado na origem do gramado:
 * - X3D = x_m - 52.5 (-52.5 gol esquerdo → +52.5 gol direito)
 * - Z3D = y_m - 34.0 (-34.0 lateral superior → +34.0 lateral inferior)
 * - Y3D = elevação sobre o gramado
 */
function pitchTo3D(pt: Point2D, y = 0): [number, number, number] {
  return [pt.x - HALF_L, y, pt.y - HALF_W];
}

function worldXZToPitch(x3d: number, z3d: number): Point2D {
  const x = Math.max(0, Math.min(PITCH_L, x3d + HALF_L));
  const y = Math.max(0, Math.min(PITCH_W, z3d + HALF_W));
  return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
}

function buildPitchLinesGeometry(): THREE.BufferGeometry {
  const verts: number[] = [];
  const pushSeg = (x1: number, y1: number, x2: number, y2: number) => {
    verts.push(x1 - HALF_L, 0.04, y1 - HALF_W, x2 - HALF_L, 0.04, y2 - HALF_W);
  };
  const pushRect = (x: number, y: number, w: number, h: number) => {
    pushSeg(x, y, x + w, y);
    pushSeg(x + w, y, x + w, y + h);
    pushSeg(x + w, y + h, x, y + h);
    pushSeg(x, y + h, x, y);
  };

  // Perímetro e linha central
  pushRect(0, 0, PITCH_L, PITCH_W);
  pushSeg(HALF_L, 0, HALF_L, PITCH_W);

  // Círculo central (R = 9,15 m)
  const circleSteps = 48;
  for (let i = 0; i < circleSteps; i++) {
    const a1 = (i / circleSteps) * Math.PI * 2;
    const a2 = ((i + 1) / circleSteps) * Math.PI * 2;
    pushSeg(
      HALF_L + Math.cos(a1) * 9.15,
      HALF_W + Math.sin(a1) * 9.15,
      HALF_L + Math.cos(a2) * 9.15,
      HALF_W + Math.sin(a2) * 9.15
    );
  }

  // Grandes e pequenas áreas
  pushRect(0, 13.84, 16.5, 40.32);
  pushRect(0, 24.84, 5.5, 18.32);
  pushRect(PITCH_L - 16.5, 13.84, 16.5, 40.32);
  pushRect(PITCH_L - 5.5, 24.84, 5.5, 18.32);

  // Meias-luas das grandes áreas
  const arcDy = Math.sqrt(9.15 * 9.15 - 5.5 * 5.5);
  const arcAng = Math.atan2(arcDy, 5.5);
  const arcSteps = 16;
  for (let i = 0; i < arcSteps; i++) {
    const t1 = -arcAng + (i / arcSteps) * (2 * arcAng);
    const t2 = -arcAng + ((i + 1) / arcSteps) * (2 * arcAng);
    pushSeg(
      11 + Math.cos(t1) * 9.15,
      HALF_W + Math.sin(t1) * 9.15,
      11 + Math.cos(t2) * 9.15,
      HALF_W + Math.sin(t2) * 9.15
    );
    const r1 = Math.PI - arcAng + (i / arcSteps) * (2 * arcAng);
    const r2 = Math.PI - arcAng + ((i + 1) / arcSteps) * (2 * arcAng);
    pushSeg(
      PITCH_L - 11 + Math.cos(r1) * 9.15,
      HALF_W + Math.sin(r1) * 9.15,
      PITCH_L - 11 + Math.cos(r2) * 9.15,
      HALF_W + Math.sin(r2) * 9.15
    );
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  return geom;
}

function GoalFrame({ side }: { side: "left" | "right" }) {
  const x = side === "left" ? -HALF_L : HALF_L;
  const depth = side === "left" ? -2.2 : 2.2;
  const postMat = React.useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#CBD5E1", roughness: 0.4 }),
    []
  );
  React.useEffect(() => () => postMat.dispose(), [postMat]);

  return (
    <group position={[x, 0, 0]}>
      {/* Postes */}
      <mesh position={[0, 1.22, -3.66]} material={postMat}>
        <cylinderGeometry args={[0.09, 0.09, 2.44, 8]} />
      </mesh>
      <mesh position={[0, 1.22, 3.66]} material={postMat}>
        <cylinderGeometry args={[0.09, 0.09, 2.44, 8]} />
      </mesh>
      {/* Travessão */}
      <mesh
        position={[0, 2.44, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        material={postMat}
      >
        <cylinderGeometry args={[0.09, 0.09, 7.32, 8]} />
      </mesh>
      {/* Profundidade sutil da rede */}
      <mesh position={[depth / 2, 1.22, 0]}>
        <boxGeometry args={[Math.abs(depth), 2.4, 7.32]} />
        <meshBasicMaterial
          color="#94A3B8"
          wireframe
          transparent
          opacity={0.22}
        />
      </mesh>
    </group>
  );
}

function CameraAndOrbitRig({
  preset,
  resetNonce,
  focusedPoint,
  controlsDisabled,
}: {
  preset: FieldCameraPreset;
  resetNonce: number;
  focusedPoint: Point2D | null;
  controlsDisabled: boolean;
}) {
  const { camera, gl, invalidate } = useThree();
  const controlsRef = React.useRef<OrbitControls | null>(null);

  React.useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enableDamping = false; // `frameloop="demand"`: resposta imediata sem drenar GPU
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 12;
    controls.maxDistance = 165;
    controls.target.set(0, 0, 0);
    const onChange = () => invalidate();
    controls.addEventListener("change", onChange);
    controlsRef.current = controls;
    return () => {
      controls.removeEventListener("change", onChange);
      controls.dispose();
      controlsRef.current = null;
    };
  }, [camera, gl, invalidate]);

  React.useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.enabled = !controlsDisabled;
    }
  }, [controlsDisabled]);

  React.useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (preset === "top") {
      camera.position.set(0, 98, 0.01);
      controls.target.set(0, 0, 0);
    } else if (preset === "sideline") {
      camera.position.set(0, 26, 62);
      controls.target.set(0, 0, 0);
    } else if (preset === "focused" && focusedPoint) {
      const [fx, , fz] = pitchTo3D(focusedPoint, 0);
      camera.position.set(fx, 14, fz + 22);
      controls.target.set(fx, 0.8, fz);
    } else {
      // Orbital padrão (perspectiva de transmissão elevada)
      camera.position.set(0, 48, 58);
      controls.target.set(0, 0, 0);
    }
    controls.update();
    invalidate();
  }, [camera, focusedPoint, invalidate, preset, resetNonce]);

  return null;
}

function Polyline3D({
  points,
  color,
  y = 0.12,
  dashed = false,
}: {
  points: readonly Point2D[];
  color: string;
  y?: number;
  dashed?: boolean;
}) {
  const lineObj = React.useMemo(() => {
    const pts = points.map((p) => new THREE.Vector3(...pitchTo3D(p, y)));
    const geom = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = dashed
      ? new THREE.LineDashedMaterial({
          color,
          dashSize: 1.4,
          gapSize: 0.9,
        })
      : new THREE.LineBasicMaterial({ color });
    const line = new THREE.Line(geom, mat);
    if (dashed) line.computeLineDistances();
    return line;
  }, [points, color, y, dashed]);

  React.useEffect(() => {
    return () => {
      lineObj.geometry.dispose();
      (lineObj.material as THREE.Material).dispose();
    };
  }, [lineObj]);

  return <primitive object={lineObj} />;
}

function PassArc3D({ pass }: { pass: TacticalFieldPassItem }) {
  const color =
    pass.style === "through_ball"
      ? "#00D1FF"
      : pass.style === "lofted"
        ? "#F59E0B"
        : "#E2E8F0";

  const lineObj = React.useMemo(() => {
    const steps = pass.style === "lofted" ? 20 : 2;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x =
        pass.from_pitch_m.x + (pass.to_pitch_m.x - pass.from_pitch_m.x) * t;
      const y =
        pass.from_pitch_m.y + (pass.to_pitch_m.y - pass.from_pitch_m.y) * t;
      const elev =
        pass.style === "lofted" ? 0.2 + Math.sin(t * Math.PI) * 4.2 : 0.16;
      pts.push(new THREE.Vector3(...pitchTo3D({ x, y }, elev)));
    }
    const geom = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineDashedMaterial({
      color,
      dashSize: 1.6,
      gapSize: 0.9,
    });
    const line = new THREE.Line(geom, mat);
    line.computeLineDistances();
    return line;
  }, [pass, color]);

  React.useEffect(() => {
    return () => {
      lineObj.geometry.dispose();
      (lineObj.material as THREE.Material).dispose();
    };
  }, [lineObj]);

  return <primitive object={lineObj} />;
}

function SceneContent({
  actors,
  passes = [],
  activeBall = null,
  selectedActorId,
  secondaryActorId = null,
  onSelectActor,
  cameraPreset,
  cameraResetNonce,
  interactionMode = "select",
  onPitchClick,
  onDragActor,
  supportBoundsM = null,
  compareShowOrigins = false,
  measuredDistanceM = null,
  isSimulation = false,
  onWebGLUnavailable,
}: VisionField3DSceneProps) {
  const { gl, invalidate } = useThree();
  const [draggingActorId, setDraggingActorId] = React.useState<string | null>(
    null
  );

  // Geometrias compartilhadas (alocadas uma única vez e descartadas ao sair!)
  const sharedGeoms = React.useMemo(() => {
    return {
      pitchLines: buildPitchLinesGeometry(),
      body: new THREE.CylinderGeometry(0.45, 0.52, 1.45, 14),
      head: new THREE.SphereGeometry(0.32, 12, 10),
      baseRing: new THREE.RingGeometry(0.68, 0.95, 20),
      selectRing: new THREE.RingGeometry(1.05, 1.35, 24),
      ghostRing: new THREE.RingGeometry(0.55, 0.85, 20),
      ball: new THREE.SphereGeometry(0.34, 14, 12),
    };
  }, []);

  React.useEffect(() => {
    return () => {
      Object.values(sharedGeoms).forEach((g) => g.dispose());
    };
  }, [sharedGeoms]);

  // Monitora contexto perdido e pausa fora de foco
  React.useEffect(() => {
    const dom = gl.domElement;
    const onLost = (ev: Event) => {
      ev.preventDefault();
      onWebGLUnavailable("contexto WebGL perdido ou interrompido");
    };
    const onVisChange = () => {
      if (document.visibilityState === "visible") {
        invalidate();
      }
    };
    dom.addEventListener("webglcontextlost", onLost);
    document.addEventListener("visibilitychange", onVisChange);
    return () => {
      dom.removeEventListener("webglcontextlost", onLost);
      document.removeEventListener("visibilitychange", onVisChange);
    };
  }, [gl, invalidate, onWebGLUnavailable]);

  // Invalida sob demanda sempre que dados ou seleção mudarem
  React.useEffect(() => {
    invalidate();
  }, [
    actors,
    passes,
    activeBall,
    selectedActorId,
    secondaryActorId,
    compareShowOrigins,
    measuredDistanceM,
    supportBoundsM,
    invalidate,
  ]);

  // Sem animações contínuas desnecessárias (frameloop="demand")
  useFrame(() => undefined);

  const selectedActor = actors.find((a) => a.id === selectedActorId) ?? null;
  const secondaryActor = actors.find((a) => a.id === secondaryActorId) ?? null;

  const pitchLinesObj = React.useMemo(() => {
    const mat = new THREE.LineBasicMaterial({ color: "#94A3B8" });
    return new THREE.LineSegments(sharedGeoms.pitchLines, mat);
  }, [sharedGeoms.pitchLines]);

  React.useEffect(() => {
    return () => {
      (pitchLinesObj.material as THREE.Material).dispose();
    };
  }, [pitchLinesObj]);

  const controlsDisabled =
    draggingActorId !== null || interactionMode === "move_actor";

  return (
    <>
      <color attach="background" args={["#0B0E14"]} />
      <ambientLight intensity={0.78} />
      <directionalLight position={[28, 65, 32]} intensity={0.95} />
      <directionalLight position={[-30, 42, -25]} intensity={0.35} />

      <CameraAndOrbitRig
        preset={cameraPreset}
        resetNonce={cameraResetNonce}
        focusedPoint={selectedActor?.position_pitch_m ?? null}
        controlsDisabled={controlsDisabled}
      />

      {/* Base do gramado (recebe cliques/arraste de simulação no plano y=0) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        onPointerDown={(ev) => {
          if (interactionMode === "select" || !onPitchClick) return;
          ev.stopPropagation();
          onPitchClick(worldXZToPitch(ev.point.x, ev.point.z));
        }}
        onPointerMove={(ev) => {
          if (!draggingActorId || !onDragActor) return;
          ev.stopPropagation();
          onDragActor(draggingActorId, worldXZToPitch(ev.point.x, ev.point.z));
        }}
        onPointerUp={() => {
          if (draggingActorId) setDraggingActorId(null);
        }}
      >
        <planeGeometry args={[PITCH_L + 8, PITCH_W + 8]} />
        <meshStandardMaterial color="#0F2638" roughness={0.92} metalness={0.05} />
      </mesh>

      {/* Gramado jogável */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <planeGeometry args={[PITCH_L, PITCH_W]} />
        <meshStandardMaterial color="#13344A" roughness={0.9} metalness={0.04} />
      </mesh>

      {/* Região sustentada pelas referências de calibração */}
      {supportBoundsM && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[
            (Math.max(0, supportBoundsM.min_x) +
              Math.min(PITCH_L, supportBoundsM.max_x)) /
              2 -
              HALF_L,
            0.025,
            (Math.max(0, supportBoundsM.min_y) +
              Math.min(PITCH_W, supportBoundsM.max_y)) /
              2 -
              HALF_W,
          ]}
        >
          <planeGeometry
            args={[
              Math.max(
                1,
                Math.min(PITCH_L, supportBoundsM.max_x) -
                  Math.max(0, supportBoundsM.min_x)
              ),
              Math.max(
                1,
                Math.min(PITCH_W, supportBoundsM.max_y) -
                  Math.max(0, supportBoundsM.min_y)
              ),
            ]}
          />
          <meshBasicMaterial color="#2F6BFF" transparent opacity={0.12} />
        </mesh>
      )}

      {/* Linhas FIFA 105×68 m e traves nos dois gols */}
      <primitive object={pitchLinesObj} />
      <GoalFrame side="left" />
      <GoalFrame side="right" />

      {/* Passes simulados */}
      {passes.map((pass) => (
        <PassArc3D key={pass.pass_id} pass={pass} />
      ))}

      {/* Linha de medição entre dois atletas (somente quando autorizada) */}
      {measuredDistanceM !== null && selectedActor && secondaryActor && (
        <Polyline3D
          points={[
            selectedActor.position_pitch_m,
            secondaryActor.position_pitch_m,
          ]}
          color="#00D1FF"
          y={0.22}
          dashed
        />
      )}

      {/* Marcadores 2,5D dos atletas */}
      {actors.map((actor) => {
        const [wx, , wz] = pitchTo3D(actor.position_pitch_m, 0);
        const col = TEAM_HEX[actor.team_id];
        const isSelected =
          actor.id === selectedActorId || actor.id === secondaryActorId;
        const isEstimated =
          actor.position_source === "estimated" ||
          actor.in_supported_area === false;

        return (
          <group key={actor.id}>
            {/* Trajetória hipotética */}
            {actor.path_waypoints_m && actor.path_waypoints_m.length >= 2 && (
              <Polyline3D
                points={actor.path_waypoints_m}
                color={col}
                y={0.14}
                dashed
              />
            )}

            {/* Fantasma da posição original no modo Comparar */}
            {compareShowOrigins && actor.origin_pitch_m && (
              <>
                <Polyline3D
                  points={[actor.origin_pitch_m, actor.position_pitch_m]}
                  color="#94A3B8"
                  y={0.1}
                  dashed
                />
                <mesh
                  geometry={sharedGeoms.ghostRing}
                  rotation={[-Math.PI / 2, 0, 0]}
                  position={pitchTo3D(actor.origin_pitch_m, 0.06)}
                >
                  <meshBasicMaterial
                    color={col}
                    transparent
                    opacity={0.55}
                    side={THREE.DoubleSide}
                  />
                </mesh>
              </>
            )}

            {/* Ator 2,5D estilizado */}
            <group
              position={[wx, 0, wz]}
              onPointerDown={(ev) => {
                ev.stopPropagation();
                onSelectActor(actor.id);
                if (interactionMode === "move_actor" && onDragActor) {
                  setDraggingActorId(actor.id);
                }
              }}
              onPointerUp={(ev) => {
                ev.stopPropagation();
                if (draggingActorId === actor.id) setDraggingActorId(null);
              }}
            >
              <mesh geometry={sharedGeoms.body} position={[0, 0.78, 0]}>
                <meshStandardMaterial
                  color={col}
                  roughness={0.45}
                  metalness={0.15}
                />
              </mesh>
              <mesh geometry={sharedGeoms.head} position={[0, 1.78, 0]}>
                <meshStandardMaterial color="#E2E8F0" roughness={0.5} />
              </mesh>
              {/* Anel de procedência / estimativa */}
              <mesh
                geometry={sharedGeoms.baseRing}
                rotation={[-Math.PI / 2, 0, 0]}
                position={[0, 0.05, 0]}
              >
                <meshBasicMaterial
                  color={isEstimated && !isSimulation ? "#F59E0B" : col}
                  side={THREE.DoubleSide}
                  transparent
                  opacity={0.85}
                />
              </mesh>
              {isSelected && (
                <mesh
                  geometry={sharedGeoms.selectRing}
                  rotation={[-Math.PI / 2, 0, 0]}
                  position={[0, 0.07, 0]}
                >
                  <meshBasicMaterial color="#00D1FF" side={THREE.DoubleSide} />
                </mesh>
              )}
            </group>
          </group>
        );
      })}

      {/* Bola hipotética na simulação */}
      {activeBall && (
        <mesh
          geometry={sharedGeoms.ball}
          position={pitchTo3D(
            activeBall.current_pitch_m,
            Math.max(0.34, activeBall.elevation_m)
          )}
        >
          <meshStandardMaterial color="#FFFFFF" roughness={0.3} />
        </mesh>
      )}
    </>
  );
}

/**
 * Cena 3D tática 2,5D (Three.js + React Three Fiber) carregada dinamicamente
 * apenas sob demanda no Modo 02 (Campo 3D) e Modo 03 (Simulação).
 * 1 canvas por vez, `frameloop="demand"`, DPR adaptativo 1–1,5 e descarte ao desmontar.
 */
export default function VisionField3DScene(props: VisionField3DSceneProps) {
  const rendererRef = React.useRef<THREE.WebGLRenderer | null>(null);

  React.useEffect(() => {
    return () => {
      if (rendererRef.current) {
        try {
          rendererRef.current.dispose();
          rendererRef.current.forceContextLoss();
        } catch {
          // contexto já liberado
        }
        rendererRef.current = null;
      }
    };
  }, []);

  return (
    <div
      data-vision-field-view="webgl-3d"
      className="relative h-[340px] sm:h-[440px] lg:h-[500px] w-full overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[#0B0E14]"
    >
      <Canvas
        frameloop="demand"
        dpr={[1, 1.5]}
        camera={{ fov: 44, near: 0.5, far: 400, position: [0, 48, 58] }}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: "high-performance",
          preserveDrawingBuffer: false,
        }}
        onCreated={({ gl }) => {
          rendererRef.current = gl;
        }}
      >
        <SceneContent {...props} />
      </Canvas>
    </div>
  );
}
