import { useMemo } from 'react';
import { Line } from '@react-three/drei';

interface Pitch3DProps {
  lengthM?: number;
  widthM?: number;
}

/**
 * Converte coordenadas do contrato (x: 0..105m, y: 0..68m)
 * para espaço 3D centrado na origem do campo:
 * X_3d = x - length/2, Z_3d = y - width/2, Y_3d = elevação.
 */
export function pitchToWorld(x: number, y: number, lengthM = 105, widthM = 68): [number, number, number] {
  return [x - lengthM / 2, 0, y - widthM / 2];
}

function makeArcPoints(
  cx: number,
  cy: number,
  radius: number,
  startRad: number,
  endRad: number,
  segments: number,
  lengthM: number,
  widthM: number
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= segments; i++) {
    const t = startRad + ((endRad - startRad) * i) / segments;
    const [wx, , wz] = pitchToWorld(cx + Math.cos(t) * radius, cy + Math.sin(t) * radius, lengthM, widthM);
    pts.push([wx, 0.03, wz]);
  }
  return pts;
}

export function Pitch3D({ lengthM = 105, widthM = 68 }: Pitch3DProps) {
  const polylines = useMemo(() => {
    const yLine = 0.03;
    const p = (x: number, y: number): [number, number, number] => {
      const [wx, , wz] = pitchToWorld(x, y, lengthM, widthM);
      return [wx, yLine, wz];
    };

    const halfX = lengthM / 2;
    const halfY = widthM / 2;

    const lines: [number, number, number][][] = [
      // Perímetro externo
      [p(0, 0), p(lengthM, 0), p(lengthM, widthM), p(0, widthM), p(0, 0)],
      // Linha central
      [p(halfX, 0), p(halfX, widthM)],
      // Grande área esquerda
      [p(0, halfY - 20.16), p(16.5, halfY - 20.16), p(16.5, halfY + 20.16), p(0, halfY + 20.16)],
      // Pequena área esquerda
      [p(0, halfY - 9.16), p(5.5, halfY - 9.16), p(5.5, halfY + 9.16), p(0, halfY + 9.16)],
      // Grande área direita
      [
        p(lengthM, halfY - 20.16),
        p(lengthM - 16.5, halfY - 20.16),
        p(lengthM - 16.5, halfY + 20.16),
        p(lengthM, halfY + 20.16),
      ],
      // Pequena área direita
      [
        p(lengthM, halfY - 9.16),
        p(lengthM - 5.5, halfY - 9.16),
        p(lengthM - 5.5, halfY + 9.16),
        p(lengthM, halfY + 9.16),
      ],
      // Círculo central
      makeArcPoints(halfX, halfY, 9.15, 0, Math.PI * 2, 72, lengthM, widthM),
      // Meias-luas
      makeArcPoints(11, halfY, 9.15, -0.927, 0.927, 28, lengthM, widthM),
      makeArcPoints(lengthM - 11, halfY, 9.15, Math.PI - 0.927, Math.PI + 0.927, 28, lengthM, widthM),
    ];

    return lines;
  }, [lengthM, widthM]);

  // Faixas sutis de corte de gramado para referência métrica tática
  const stripes = useMemo(() => {
    const count = 14;
    const stripeW = lengthM / count;
    return Array.from({ length: count }, (_, idx) => ({
      x: -lengthM / 2 + stripeW * (idx + 0.5),
      width: stripeW,
      color: idx % 2 === 0 ? '#14291F' : '#183225',
    }));
  }, [lengthM]);

  return (
    <group>
      {/* Plataforma base Deep Carbon */}
      <mesh position={[0, -0.35, 0]} receiveShadow>
        <boxGeometry args={[lengthM + 10, 0.65, widthM + 10]} />
        <meshStandardMaterial color="#0F1520" roughness={0.92} metalness={0.05} />
      </mesh>

      {/* Faixas de gramado tático */}
      {stripes.map((s, idx) => (
        <mesh key={idx} rotation={[-Math.PI / 2, 0, 0]} position={[s.x, 0, 0]} receiveShadow>
          <planeGeometry args={[s.width, widthM]} />
          <meshStandardMaterial color={s.color} roughness={0.95} metalness={0.02} />
        </mesh>
      ))}

      {/* Linhas regulamentares FIFA */}
      {polylines.map((pts, idx) => (
        <Line key={idx} points={pts} color="#CBD5E1" lineWidth={1.6} transparent opacity={0.85} />
      ))}

      {/* Marcas de pênalti e centro */}
      {[
        [lengthM / 2, widthM / 2],
        [11, widthM / 2],
        [lengthM - 11, widthM / 2],
      ].map(([px, py], idx) => {
        const [wx, , wz] = pitchToWorld(px, py, lengthM, widthM);
        return (
          <mesh key={idx} rotation={[-Math.PI / 2, 0, 0]} position={[wx, 0.035, wz]}>
            <circleGeometry args={[0.28, 16]} />
            <meshBasicMaterial color="#E2E8F0" />
          </mesh>
        );
      })}

      {/* Traves minimalistas (7,32m largura x 2,44m altura) */}
      {[-lengthM / 2, lengthM / 2].map((gx, sideIdx) => {
        const sign = sideIdx === 0 ? -1 : 1;
        return (
          <group key={sideIdx} position={[gx, 0, 0]}>
            {/* Postes */}
            <mesh position={[0, 1.22, -3.66]}>
              <cylinderGeometry args={[0.07, 0.07, 2.44, 10]} />
              <meshStandardMaterial color="#E2E8F0" roughness={0.4} />
            </mesh>
            <mesh position={[0, 1.22, 3.66]}>
              <cylinderGeometry args={[0.07, 0.07, 2.44, 10]} />
              <meshStandardMaterial color="#E2E8F0" roughness={0.4} />
            </mesh>
            {/* Travessão */}
            <mesh position={[0, 2.44, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.07, 0.07, 7.32, 10]} />
              <meshStandardMaterial color="#E2E8F0" roughness={0.4} />
            </mesh>
            {/* Volume sutil da rede */}
            <mesh position={[sign * 1.1, 1.22, 0]}>
              <boxGeometry args={[2.2, 2.44, 7.32]} />
              <meshStandardMaterial color="#94A3B8" transparent opacity={0.1} wireframe />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
