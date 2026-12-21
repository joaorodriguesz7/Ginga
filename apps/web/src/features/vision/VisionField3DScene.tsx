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
  /** DPR máximo adaptativo (1.5 normal, 1 sob queda sustentada de desempenho) */
  dprCap?: 1 | 1.5;
  /** Degradação sustentada: simplifica sombras de contato e material */
  perfDegraded?: boolean;
  /** Dispara acomodação de entrada a partir da região de apoio ao concluir dissolução */
  arrivalNonce?: number;
  onSceneReady?: () => void;
  onCameraTransitionActiveChange?: (active: boolean) => void;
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
 * Converte coordenadas FIFA 105 × 68 m (`origin: "top_left"`)
 * para espaço 3D centrado na origem do gramado.
 */
function pitchTo3D(pt: Point2D, y = 0): [number, number, number] {
  return [pt.x - HALF_L, y, pt.y - HALF_W];
}

function worldXZToPitch(x3d: number, z3d: number): Point2D {
  const x = Math.max(0, Math.min(PITCH_L, x3d + HALF_L));
  const y = Math.max(0, Math.min(PITCH_W, z3d + HALF_W));
  return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
}

/** Curva de acomodação editorial suave sem rebote (`coverSettle`) */
function easeCoverSettle(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3.4);
}

/* ============================================================================
 * SHADER PROCEDURAL ORIGINAL DO GRAMADO (FASE 7 — COORDENADAS FIFA 105×68 m)
 * - Faixas de corte reais em metros do campo (18 faixas de ~5,83 m)
 * - Variação sutil de fibra com atenuação via `fwidth` (zero aliasing/moiré)
 * - Linhas oficiais FIFA anti-aliased analiticamente no fragment shader
 * - Zero névoa, zero bloom, zero pós-processamento borrando linhas
 * ========================================================================== */

const TURF_VERTEX_SHADER = /* glsl */ `
  varying vec2 vPitchM;
  void main() {
    // uv.x: 0..1 -> 0..105 m; uv.y: 0..1 -> 68..0 m (top_left origin)
    vPitchM = vec2(uv.x * 105.0, (1.0 - uv.y) * 68.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const TURF_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  varying vec2 vPitchM;
  uniform float uSimTint;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  // Distância mínima até segmento de linha em metros
  float sdSegment(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h);
  }

  // Distância até retângulo vazado [x0..x1] x [y0..y1]
  float sdRectStroke(vec2 p, float x0, float y0, float x1, float y1) {
    float dTop = sdSegment(p, vec2(x0, y0), vec2(x1, y0));
    float dBot = sdSegment(p, vec2(x0, y1), vec2(x1, y1));
    float dLeft = sdSegment(p, vec2(x0, y0), vec2(x0, y1));
    float dRight = sdSegment(p, vec2(x1, y0), vec2(x1, y1));
    return min(min(dTop, dBot), min(dLeft, dRight));
  }

  void main() {
    vec2 p = vPitchM;
    vec2 fwVec = fwidth(p);
    float fw = max(max(fwVec.x, fwVec.y), 0.04);

    // 1. Faixas de corte em coordenadas reais do campo (18 faixas = 5.833 m)
    float stripeIndex = floor(p.x / (105.0 / 18.0));
    float stripeAlt = mod(stripeIndex, 2.0);

    // Base editorial escura de alta legibilidade para marcadores azuis, âmbar e ciano
    vec3 turfDark = mix(vec3(0.068, 0.168, 0.125), vec3(0.062, 0.155, 0.180), uSimTint);
    vec3 turfLight = mix(vec3(0.088, 0.210, 0.154), vec3(0.078, 0.192, 0.222), uSimTint);
    vec3 baseColor = mix(turfDark, turfLight, stripeAlt);

    // 2. Variação sutil de fibra controlada por derivada de tela (zero shimmering distante)
    float detailFade = 1.0 - smoothstep(0.12, 0.65, fw);
    float micro = (hash21(floor(p * 6.0)) - 0.5) * 0.022;
    float crossGrain = sin(p.y * 5.2 + p.x * 0.6) * 0.008;
    baseColor += (micro + crossGrain) * detailFade;

    // Vinheta suave de borda apenas para hierarquia espacial (nunca névoa)
    vec2 normCenter = (p - vec2(52.5, 34.0)) / vec2(52.5, 34.0);
    float edgeShade = 1.0 - dot(normCenter, normCenter) * 0.09;
    baseColor *= edgeShade;

    // 3. Linhas oficiais FIFA (105 x 68 m) nítidas com controle de aliasing via fwidth
    float d = 100.0;
    // Perímetro e linha central
    d = min(d, sdRectStroke(p, 0.12, 0.12, 104.88, 67.88));
    d = min(d, sdSegment(p, vec2(52.5, 0.12), vec2(52.5, 67.88)));
    // Círculo central (R = 9.15 m) e marca central
    d = min(d, abs(length(p - vec2(52.5, 34.0)) - 9.15));
    float centerDot = length(p - vec2(52.5, 34.0)) - 0.34;
    // Grandes áreas (16.5 x 40.32) e pequenas áreas (5.5 x 18.32)
    d = min(d, sdRectStroke(p, 0.12, 13.84, 16.5, 54.16));
    d = min(d, sdRectStroke(p, 0.12, 24.84, 5.5, 43.16));
    d = min(d, sdRectStroke(p, 88.5, 13.84, 104.88, 54.16));
    d = min(d, sdRectStroke(p, 99.5, 24.84, 104.88, 43.16));
    // Marcas de pênalti (11 m e 94 m)
    float penDotL = length(p - vec2(11.0, 34.0)) - 0.30;
    float penDotR = length(p - vec2(94.0, 34.0)) - 0.30;
    // Meias-luas das grandes áreas (fora de x=16.5 e x=88.5)
    if (p.x > 16.5) {
      d = min(d, abs(length(p - vec2(11.0, 34.0)) - 9.15));
    }
    if (p.x < 88.5) {
      d = min(d, abs(length(p - vec2(94.0, 34.0)) - 9.15));
    }
    // Arcos de escanteio (R = 1.0 m)
    if (p.x < 2.2 && p.y < 2.2) d = min(d, abs(length(p - vec2(0.12, 0.12)) - 1.0));
    if (p.x < 2.2 && p.y > 65.8) d = min(d, abs(length(p - vec2(0.12, 67.88)) - 1.0));
    if (p.x > 102.8 && p.y < 2.2) d = min(d, abs(length(p - vec2(104.88, 0.12)) - 1.0));
    if (p.x > 102.8 && p.y > 65.8) d = min(d, abs(length(p - vec2(104.88, 67.88)) - 1.0));

    float lineHalfW = max(0.085, fw * 0.65);
    float lineAlpha = 1.0 - smoothstep(lineHalfW - fw * 0.55, lineHalfW + fw * 0.85, d);
    float dotDist = min(centerDot, min(penDotL, penDotR));
    float dotAlpha = 1.0 - smoothstep(-fw * 0.6, fw * 0.6, dotDist);
    float markMask = max(lineAlpha, dotAlpha);

    vec3 lineColor = vec3(0.86, 0.90, 0.94);
    vec3 finalCol = mix(baseColor, lineColor, markMask * 0.84);

    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

function createContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.5
  );
  grad.addColorStop(0, "rgba(0, 0, 0, 0.52)");
  grad.addColorStop(0.55, "rgba(0, 0, 0, 0.24)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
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

  pushRect(0, 0, PITCH_L, PITCH_W);
  pushSeg(HALF_L, 0, HALF_L, PITCH_W);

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

  pushRect(0, 13.84, 16.5, 40.32);
  pushRect(0, 24.84, 5.5, 18.32);
  pushRect(PITCH_L - 16.5, 13.84, 16.5, 40.32);
  pushRect(PITCH_L - 5.5, 24.84, 5.5, 18.32);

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
    () => new THREE.MeshStandardMaterial({ color: "#E2E8F0", roughness: 0.36 }),
    []
  );
  React.useEffect(() => () => postMat.dispose(), [postMat]);

  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, 1.22, -3.66]} material={postMat}>
        <cylinderGeometry args={[0.09, 0.09, 2.44, 8]} />
      </mesh>
      <mesh position={[0, 1.22, 3.66]} material={postMat}>
        <cylinderGeometry args={[0.09, 0.09, 2.44, 8]} />
      </mesh>
      <mesh
        position={[0, 2.44, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        material={postMat}
      >
        <cylinderGeometry args={[0.09, 0.09, 7.32, 8]} />
      </mesh>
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

function computeCameraPose(
  preset: FieldCameraPreset,
  focusedPoint: Point2D | null
): { pos: THREE.Vector3; target: THREE.Vector3 } {
  if (preset === "top") {
    return {
      pos: new THREE.Vector3(0, 96, 0.01),
      target: new THREE.Vector3(0, 0, 0),
    };
  }
  if (preset === "sideline") {
    return {
      pos: new THREE.Vector3(0, 24, 60),
      target: new THREE.Vector3(0, 0, 0),
    };
  }
  if (preset === "focused" && focusedPoint) {
    const [fx, , fz] = pitchTo3D(focusedPoint, 0);
    return {
      pos: new THREE.Vector3(fx, 15, fz + 22),
      target: new THREE.Vector3(fx, 0.8, fz),
    };
  }
  // Orbital padrão (perspectiva de transmissão tática elevada)
  return {
    pos: new THREE.Vector3(0, 46, 56),
    target: new THREE.Vector3(0, 0, 0),
  };
}

/**
 * Controlador de câmera com interpolação pelo caminho curto, proteção de altura
 * sobre o gramado, cancelamento imediato no primeiro gesto do usuário e zero
 * trabalho contínuo em repouso (`frameloop="demand"`).
 */
function CameraAndOrbitRig({
  preset,
  resetNonce,
  arrivalNonce,
  supportBoundsM,
  focusedPoint,
  controlsDisabled,
  reducedMotion,
  onTransitionActiveChange,
}: {
  preset: FieldCameraPreset;
  resetNonce: number;
  arrivalNonce: number;
  supportBoundsM: SupportBoundsMeters | null;
  focusedPoint: Point2D | null;
  controlsDisabled: boolean;
  reducedMotion: boolean;
  onTransitionActiveChange?: (active: boolean) => void;
}) {
  const { camera, gl, invalidate } = useThree();
  const controlsRef = React.useRef<OrbitControls | null>(null);
  const initializedRef = React.useRef(false);
  const lastArrivalNonceRef = React.useRef(arrivalNonce);

  const animRef = React.useRef<{
    active: boolean;
    startTs: number;
    durationMs: number;
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
  } | null>(null);

  const notifyTransition = React.useCallback(
    (active: boolean) => {
      onTransitionActiveChange?.(active);
    },
    [onTransitionActiveChange]
  );

  const cancelAnimation = React.useCallback(() => {
    if (animRef.current?.active) {
      animRef.current.active = false;
      notifyTransition(false);
    }
  }, [notifyTransition]);

  React.useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enableDamping = false;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 12;
    controls.maxDistance = 165;
    controls.target.set(0, 0, 0);

    const onChange = () => invalidate();
    const onUserStart = () => cancelAnimation();

    controls.addEventListener("change", onChange);
    controls.addEventListener("start", onUserStart);
    gl.domElement.addEventListener("pointerdown", onUserStart, { passive: true });
    gl.domElement.addEventListener("wheel", onUserStart, { passive: true });

    controlsRef.current = controls;
    return () => {
      cancelAnimation();
      controls.removeEventListener("change", onChange);
      controls.removeEventListener("start", onUserStart);
      gl.domElement.removeEventListener("pointerdown", onUserStart);
      gl.domElement.removeEventListener("wheel", onUserStart);
      controls.dispose();
      controlsRef.current = null;
    };
  }, [camera, gl, invalidate, cancelAnimation]);

  React.useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.enabled = !controlsDisabled;
    }
  }, [controlsDisabled]);

  // Transição suave entre presets de câmera (ou instantânea no 1º render / reducedMotion)
  React.useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    const goal = computeCameraPose(preset, focusedPoint);

    if (!initializedRef.current || reducedMotion) {
      initializedRef.current = true;
      cancelAnimation();
      camera.position.copy(goal.pos);
      controls.target.copy(goal.target);
      controls.update();
      invalidate();
      return;
    }

    animRef.current = {
      active: true,
      startTs: performance.now(),
      durationMs: 480,
      fromPos: camera.position.clone(),
      toPos: goal.pos,
      fromTarget: controls.target.clone(),
      toTarget: goal.target,
    };
    notifyTransition(true);
    invalidate();
  }, [
    camera,
    focusedPoint,
    invalidate,
    preset,
    resetNonce,
    reducedMotion,
    cancelAnimation,
    notifyTransition,
  ]);

  // Acomodação tática após dissolução Vídeo → Campo 3D (450–650 ms, 540 ms alvo)
  React.useEffect(() => {
    if (arrivalNonce === lastArrivalNonceRef.current) return;
    lastArrivalNonceRef.current = arrivalNonce;
    const controls = controlsRef.current;
    if (!controls || reducedMotion) return;

    const goal = computeCameraPose(preset, focusedPoint);
    const cx = supportBoundsM
      ? Math.max(0, Math.min(PITCH_L, (supportBoundsM.min_x + supportBoundsM.max_x) / 2)) -
        HALF_L
      : 0;
    const cz = supportBoundsM
      ? Math.max(0, Math.min(PITCH_W, (supportBoundsM.min_y + supportBoundsM.max_y) / 2)) -
        HALF_W
      : 0;

    // Ponto de chegada de apresentação alinhado à região calibrada (nunca atravessa o gramado)
    const startPos = new THREE.Vector3(cx * 0.55, 30, Math.min(68, cz + 44));
    const startTarget = new THREE.Vector3(cx * 0.65, 0, cz * 0.65);

    camera.position.copy(startPos);
    controls.target.copy(startTarget);
    controls.update();

    animRef.current = {
      active: true,
      startTs: performance.now(),
      durationMs: 540,
      fromPos: startPos,
      toPos: goal.pos,
      fromTarget: startTarget,
      toTarget: goal.target,
    };
    notifyTransition(true);
    invalidate();
  }, [
    arrivalNonce,
    camera,
    focusedPoint,
    invalidate,
    preset,
    reducedMotion,
    supportBoundsM,
    notifyTransition,
  ]);

  useFrame(() => {
    const anim = animRef.current;
    const controls = controlsRef.current;
    if (!anim || !anim.active || !controls) return;

    const rawT = (performance.now() - anim.startTs) / anim.durationMs;
    const eased = easeCoverSettle(rawT);

    // Interpolação pelo caminho curto com elevação mínima garantida acima do gramado
    const nextPos = anim.fromPos.clone().lerp(anim.toPos, eased);
    const arcLift = Math.sin(Math.min(1, rawT) * Math.PI) * 3.5;
    nextPos.y = Math.max(4.5, nextPos.y + arcLift);

    camera.position.copy(nextPos);
    controls.target.lerpVectors(anim.fromTarget, anim.toTarget, eased);
    controls.update();

    if (rawT >= 1) {
      camera.position.copy(anim.toPos);
      controls.target.copy(anim.toTarget);
      controls.update();
      anim.active = false;
      notifyTransition(false);
    }
    invalidate();
  });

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
  reducedMotion = false,
  perfDegraded = false,
  arrivalNonce = 0,
  onSceneReady,
  onCameraTransitionActiveChange,
  onWebGLUnavailable,
}: VisionField3DSceneProps) {
  const { gl, invalidate } = useThree();
  const [draggingActorId, setDraggingActorId] = React.useState<string | null>(
    null
  );
  const [shaderFailed, setShaderFailed] = React.useState(false);

  // Geometrias compartilhadas (alocadas 1x e descartadas no unmount)
  const sharedGeoms = React.useMemo(() => {
    return {
      pitchLines: buildPitchLinesGeometry(),
      body: new THREE.CylinderGeometry(0.45, 0.52, 1.45, 16),
      head: new THREE.SphereGeometry(0.32, 14, 12),
      baseRing: new THREE.RingGeometry(0.68, 0.95, 24),
      simDiamond: new THREE.RingGeometry(0.95, 1.24, 4),
      selectRing: new THREE.RingGeometry(1.12, 1.42, 24),
      ghostRing: new THREE.RingGeometry(0.55, 0.85, 20),
      contactShadow: new THREE.CircleGeometry(1.18, 20),
      ball: new THREE.SphereGeometry(0.34, 14, 12),
    };
  }, []);

  React.useEffect(() => {
    return () => {
      Object.values(sharedGeoms).forEach((g) => g.dispose());
    };
  }, [sharedGeoms]);

  // Textura procedural leve de sombra de contato por marcador (descartada no unmount)
  const contactShadowMat = React.useMemo(() => {
    const tex = createContactShadowTexture();
    return {
      tex,
      mat: new THREE.MeshBasicMaterial({
        map: tex ?? undefined,
        color: tex ? "#FFFFFF" : "#000000",
        transparent: true,
        opacity: tex ? 0.9 : 0.32,
        depthWrite: false,
      }),
    };
  }, []);

  React.useEffect(() => {
    return () => {
      contactShadowMat.mat.dispose();
      contactShadowMat.tex?.dispose();
    };
  }, [contactShadowMat]);

  // Shader procedural original do gramado com alternativa de material leve
  const turfShaderMat = React.useMemo(() => {
    try {
      return new THREE.ShaderMaterial({
        vertexShader: TURF_VERTEX_SHADER,
        fragmentShader: TURF_FRAGMENT_SHADER,
        uniforms: {
          uSimTint: { value: isSimulation ? 0.35 : 0.0 },
        },
        extensions: {
          derivatives: true,
        } as THREE.ShaderMaterialParameters["extensions"],
      });
    } catch {
      setShaderFailed(true);
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    if (turfShaderMat?.uniforms.uSimTint) {
      turfShaderMat.uniforms.uSimTint.value = isSimulation ? 0.35 : 0.0;
      invalidate();
    }
  }, [turfShaderMat, isSimulation, invalidate]);

  React.useEffect(() => {
    return () => {
      turfShaderMat?.dispose();
    };
  }, [turfShaderMat]);

  const useProceduralShader = Boolean(turfShaderMat && !shaderFailed && !perfDegraded);

  // Fallback vetorial de linhas FIFA caso o material leve esteja ativo
  const pitchLinesObj = React.useMemo(() => {
    const mat = new THREE.LineBasicMaterial({ color: "#CBD5E1" });
    return new THREE.LineSegments(sharedGeoms.pitchLines, mat);
  }, [sharedGeoms.pitchLines]);

  React.useEffect(() => {
    return () => {
      (pitchLinesObj.material as THREE.Material).dispose();
    };
  }, [pitchLinesObj]);

  // Notifica prontidão da cena 3D após o primeiro quadro válido
  React.useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      invalidate();
      onSceneReady?.();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [invalidate, onSceneReady]);

  // Protege contra pointerup/pointercancel fora do canvas durante arraste de atleta
  React.useEffect(() => {
    if (!draggingActorId) return;
    const clearDrag = () => setDraggingActorId(null);
    window.addEventListener("pointerup", clearDrag);
    window.addEventListener("pointercancel", clearDrag);
    window.addEventListener("blur", clearDrag);
    return () => {
      window.removeEventListener("pointerup", clearDrag);
      window.removeEventListener("pointercancel", clearDrag);
      window.removeEventListener("blur", clearDrag);
    };
  }, [draggingActorId]);

  // Monitora contexto perdido e pausa fora de foco (ignora desmontagem intencional)
  React.useEffect(() => {
    const dom = gl.domElement;
    let unmounted = false;
    const onLost = (ev: Event) => {
      if (unmounted || !dom.isConnected) return;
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
      unmounted = true;
      dom.removeEventListener("webglcontextlost", onLost);
      document.removeEventListener("visibilitychange", onVisChange);
    };
  }, [gl, invalidate, onWebGLUnavailable]);

  // Invalida sob demanda somente quando dados/estado mudam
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
    perfDegraded,
    isSimulation,
    invalidate,
  ]);

  const selectedActor = actors.find((a) => a.id === selectedActorId) ?? null;
  const secondaryActor = actors.find((a) => a.id === secondaryActorId) ?? null;

  // Separação estrita entre arrastar jogador e girar câmera
  const controlsDisabled =
    draggingActorId !== null || interactionMode === "move_actor";

  return (
    <>
      <color attach="background" args={["#0A0F17"]} />

      {/* Luz principal + preenchimento frio separando atletas do gramado (sem bloom nem névoa) */}
      <hemisphereLight args={["#DCE7F7", "#0B1620", 0.62]} />
      <directionalLight position={[28, 65, 32]} intensity={1.08} color="#F8FAFC" />
      <directionalLight position={[-34, 40, -28]} intensity={0.48} color="#93C5FD" />

      <CameraAndOrbitRig
        preset={cameraPreset}
        resetNonce={cameraResetNonce}
        arrivalNonce={arrivalNonce}
        supportBoundsM={supportBoundsM}
        focusedPoint={selectedActor?.position_pitch_m ?? null}
        controlsDisabled={controlsDisabled}
        reducedMotion={reducedMotion}
        onTransitionActiveChange={onCameraTransitionActiveChange}
      />

      {/* Base envolvente do gramado (captura cliques/arraste no plano y=0) */}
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
        <planeGeometry args={[PITCH_L + 10, PITCH_W + 10]} />
        <meshStandardMaterial color="#0C1722" roughness={0.94} metalness={0.04} />
      </mesh>

      {/* Gramado jogável (105 × 68 m): shader procedural com faixas + linhas nítidas ou material leve */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <planeGeometry args={[PITCH_L, PITCH_W]} />
        {useProceduralShader && turfShaderMat ? (
          <primitive object={turfShaderMat} attach="material" />
        ) : (
          <meshStandardMaterial color="#123225" roughness={0.9} metalness={0.04} />
        )}
      </mesh>

      {/* Linhas vetoriais apenas no fallback de material leve (no shader, linhas já são analíticas nítidas) */}
      {!useProceduralShader && <primitive object={pitchLinesObj} />}

      {/* Região sustentada pelas referências de calibração */}
      {supportBoundsM && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[
            (Math.max(0, supportBoundsM.min_x) +
              Math.min(PITCH_L, supportBoundsM.max_x)) /
              2 -
              HALF_L,
            0.022,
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
          <meshBasicMaterial
            color={isSimulation ? "#00D1FF" : "#2F6BFF"}
            transparent
            opacity={0.1}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Traves proporcionais nos dois gols */}
      <GoalFrame side="left" />
      <GoalFrame side="right" />

      {/* Passes simulados (estilo distinto: tracejado) */}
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

      {/* Marcadores 2,5D dos atletas com sombra de contato */}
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
            {/* Trajetória hipotética (tracejada em simulação) */}
            {actor.path_waypoints_m && actor.path_waypoints_m.length >= 2 && (
              <Polyline3D
                points={actor.path_waypoints_m}
                color={isSimulation ? "#00D1FF" : col}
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
                  position={pitchTo3D(actor.origin_pitch_m, 0.055)}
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

            {/* Ator 2,5D */}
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
              {/* Sombra de contato leve por marcador (simplificada sob degradação sustentada) */}
              {!perfDegraded && (
                <mesh
                  geometry={sharedGeoms.contactShadow}
                  material={contactShadowMat.mat}
                  rotation={[-Math.PI / 2, 0, 0]}
                  position={[0, 0.026, 0]}
                />
              )}

              <mesh geometry={sharedGeoms.body} position={[0, 0.78, 0]}>
                <meshStandardMaterial
                  color={col}
                  roughness={0.42}
                  metalness={0.12}
                />
              </mesh>
              <mesh geometry={sharedGeoms.head} position={[0, 1.78, 0]}>
                <meshStandardMaterial color="#F1F5F9" roughness={0.48} />
              </mesh>

              {/* Base: círculo para momento original / losango ciano em hipótese simulada */}
              <mesh
                geometry={sharedGeoms.baseRing}
                rotation={[-Math.PI / 2, 0, 0]}
                position={[0, 0.048, 0]}
              >
                <meshBasicMaterial
                  color={isEstimated && !isSimulation ? "#F59E0B" : col}
                  side={THREE.DoubleSide}
                  transparent
                  opacity={0.88}
                />
              </mesh>

              {isSimulation && (
                <mesh
                  geometry={sharedGeoms.simDiamond}
                  rotation={[-Math.PI / 2, 0, Math.PI / 4]}
                  position={[0, 0.054, 0]}
                >
                  <meshBasicMaterial
                    color="#00D1FF"
                    side={THREE.DoubleSide}
                    transparent
                    opacity={0.78}
                  />
                </mesh>
              )}

              {isSelected && (
                <mesh
                  geometry={sharedGeoms.selectRing}
                  rotation={[-Math.PI / 2, 0, 0]}
                  position={[0, 0.068, 0]}
                >
                  <meshBasicMaterial color="#00D1FF" side={THREE.DoubleSide} />
                </mesh>
              )}
            </group>
          </group>
        );
      })}

      {/* Bola hipotética na simulação com sombra de contato no plano y=0 */}
      {activeBall && (
        <group>
          {!perfDegraded && (
            <mesh
              geometry={sharedGeoms.contactShadow}
              material={contactShadowMat.mat}
              rotation={[-Math.PI / 2, 0, 0]}
              scale={[0.55, 0.55, 1]}
              position={pitchTo3D(activeBall.current_pitch_m, 0.026)}
            />
          )}
          <mesh
            geometry={sharedGeoms.ball}
            position={pitchTo3D(
              activeBall.current_pitch_m,
              Math.max(0.34, activeBall.elevation_m)
            )}
          >
            <meshStandardMaterial color="#FFFFFF" roughness={0.28} />
          </mesh>
        </group>
      )}
    </>
  );
}

/**
 * Cena 3D tática 2,5D (Three.js + React Three Fiber) carregada dinamicamente
 * apenas sob demanda no Modo 02 (Campo 3D) e Modo 03 (Simulação).
 * 1 canvas por vez, `frameloop="demand"`, DPR adaptativo 1–1,5 com histerese,
 * shader procedural original de gramado e descarte limpo ao desmontar.
 */
export default function VisionField3DScene(props: VisionField3DSceneProps) {
  const rendererRef = React.useRef<THREE.WebGLRenderer | null>(null);
  const dprMax = props.dprCap ?? 1.5;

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
      data-vision-dpr-cap={String(dprMax)}
      data-vision-perf-degraded={props.perfDegraded ? "true" : "false"}
      className="relative h-[340px] sm:h-[440px] lg:h-[500px] w-full overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[#0A0F17]"
    >
      <Canvas
        frameloop="demand"
        dpr={[1, dprMax]}
        camera={{ fov: 44, near: 0.5, far: 400, position: [0, 46, 56] }}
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
