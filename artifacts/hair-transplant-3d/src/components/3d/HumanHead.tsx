import { useRef, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

interface ZoneData {
  id: string;
  name: string;
  color: string;
  position: [number, number, number];
  description: string;
}

interface HumanHeadProps {
  wireframe: boolean;
  showZones: boolean;
  selectedZone: string | null;
  onZoneClick: (zone: ZoneData) => void;
  autoRotate: boolean;
  clayMode?: boolean;
}

const HAIR_ZONES: ZoneData[] = [
  {
    id: "frontal",
    name: "Zona Frontal",
    color: "#ef4444",
    position: [0, 1.18, 0.68],
    description: "Linha frontal de implantacao capilar. Area critica para resultados naturais.",
  },
  {
    id: "temporal-left",
    name: "Regiao Temporal Esquerda",
    color: "#f97316",
    position: [-0.72, 1.0, 0.28],
    description: "Angulo de implantacao ~30-45 graus. Importante para enquadramento facial.",
  },
  {
    id: "temporal-right",
    name: "Regiao Temporal Direita",
    color: "#f97316",
    position: [0.72, 1.0, 0.28],
    description: "Angulo de implantacao ~30-45 graus. Espelhamento simetrico da regiao esquerda.",
  },
  {
    id: "vertex",
    name: "Vertice (Topo)",
    color: "#8b5cf6",
    position: [0, 1.5, -0.08],
    description: "Area de implantacao central superior. Padrao espiral de crescimento.",
  },
  {
    id: "crown",
    name: "Coroa",
    color: "#06b6d4",
    position: [0, 1.28, -0.58],
    description: "Regiao da coroa posterior. Padrao de implantacao radial.",
  },
  {
    id: "donor",
    name: "Area Doadora",
    color: "#22c55e",
    position: [0, 0.28, -1.08],
    description: "Zona de extracao de foliculos (occipital). Resistente a DHT.",
  },
];

// ─────────────────────────────────────────────────────────────────
//  MAIN HEAD GEOMETRY
//  Deforms a high-res sphere into a realistic human cranium+face.
//  Coordinate convention:
//    y = up (1 = top of head, -1 = chin)
//    z = forward toward viewer (1 = front face)
//    x = lateral (1 = right)
//    theta = acos(y), 0=top, PI=bottom; tN = theta/PI (0..1)
//    phi = atan2(x,z), 0=front, ±PI/2=sides, ±PI=back
// ─────────────────────────────────────────────────────────────────
function createHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 96, 80);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const n = pos.count;

  for (let i = 0; i < n; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const theta = Math.acos(Math.max(-1, Math.min(1, y)));
    const phi = Math.atan2(x, z);
    const tN = theta / Math.PI; // 0=top, 1=chin

    const cosP = Math.cos(phi); // +1 = front
    const sinP = Math.sin(phi); // +1 = right ear
    const frontF = Math.max(0, cosP);
    const backF = Math.max(0, -cosP);
    const sideF = Math.abs(sinP);

    // ── BASE PROPORTIONS ──────────────────────────────────────
    let sx = 0.82;  // narrower L-R
    let sy = 1.04;  // taller
    let sz = 0.89;  // slightly shallower front-back

    // ── CRANIUM DOME (top 30%) ─────────────────────────────────
    if (tN < 0.32) {
      const f = Math.cos(tN / 0.32 * Math.PI * 0.5);
      sx += 0.04 * f;
      sz += 0.05 * f;
    }

    // ── PARIETAL WIDTH (tN 0.18-0.42) widest skull part ───────
    if (tN > 0.16 && tN < 0.44) {
      const f = Math.sin((tN - 0.16) / 0.28 * Math.PI);
      sx += 0.065 * f;
    }

    // ── OCCIPITAL BULGE (tN 0.28-0.60, back) ──────────────────
    if (tN > 0.26 && tN < 0.62) {
      const f = Math.sin((tN - 0.26) / 0.36 * Math.PI) * backF;
      sz -= 0.17 * f;
    }

    // ── FOREHEAD (tN 0.30-0.50, front) ────────────────────────
    if (tN > 0.28 && tN < 0.52) {
      const f = Math.sin((tN - 0.28) / 0.24 * Math.PI) * frontF;
      sz += 0.06 * f;
      sx -= 0.015 * f; // forehead slightly narrower
    }

    // ── TEMPORAL INDENT (tN 0.38-0.55, sides) ─────────────────
    if (tN > 0.38 && tN < 0.56) {
      const f = Math.sin((tN - 0.38) / 0.18 * Math.PI) * sideF;
      sx -= 0.055 * f;
    }

    // ── CHEEKBONES (tN 0.50-0.67) ─────────────────────────────
    if (tN > 0.50 && tN < 0.68) {
      const f = Math.sin((tN - 0.50) / 0.18 * Math.PI);
      const zone = 0.55 * sideF + 0.45 * frontF;
      sx += 0.08 * f * zone;
    }

    // ── JAW ANGLE (tN 0.65-0.82, sides) ──────────────────────
    if (tN > 0.64 && tN < 0.83) {
      const f = Math.sin((tN - 0.64) / 0.19 * Math.PI) * sideF;
      sx += 0.06 * f;
    }

    // ── CHIN NARROWING (tN 0.80-1.0) ─────────────────────────
    if (tN > 0.78) {
      const f = (tN - 0.78) / 0.22;
      sx *= (1 - 0.58 * f * f);
      sz *= (1 - 0.20 * f);
    }

    // Apply scale
    x = x * sx;
    y = y * sy;
    z = z * sz;

    // ── FACIAL DISPLACEMENTS ──────────────────────────────────

    // BROW RIDGE (tN 0.43-0.52, front + lateral)
    if (tN > 0.42 && tN < 0.53) {
      const h = Math.sin((tN - 0.42) / 0.11 * Math.PI);
      // Central glabella
      const cen = Math.max(0, 1 - Math.abs(phi) / 0.30) * frontF * h;
      z += 0.045 * cen;
      // Supraorbital (over eye brows)
      const lat = Math.max(0, (sideF - 0.25) / 0.35) * Math.max(0, frontF - 0.1) * h;
      z += 0.055 * Math.min(1, lat);
    }

    // EYE SOCKET DEPRESSIONS (bilateral)
    for (const side of [-1, 1]) {
      const ePhi = side * 0.38;
      const dP = phi - ePhi;
      const dT = tN - 0.488;
      const dist = Math.sqrt(dP * dP * 1.8 + dT * dT * 75);
      if (dist < 0.55 && frontF > 0.25) {
        const w = Math.max(0, 1 - dist / 0.55) * Math.min(1, (frontF - 0.25) / 0.45);
        z -= 0.085 * w * w;
        y -= 0.018 * w * w;
        x += side * 0.01 * w;
      }
    }

    // NOSE BRIDGE RIDGE (tN 0.48-0.61, center)
    if (tN > 0.47 && tN < 0.62 && frontF > 0.45) {
      const h = Math.sin((tN - 0.47) / 0.15 * Math.PI);
      const w = Math.max(0, 1 - Math.abs(phi) / 0.20) * ((frontF - 0.45) / 0.55);
      z += 0.06 * h * w;
    }

    // NOSE TIP PROJECTION (tN 0.60-0.71)
    if (tN > 0.59 && tN < 0.72) {
      const h = Math.sin((tN - 0.59) / 0.13 * Math.PI);
      const w = Math.max(0, 1 - Math.abs(phi) / 0.30) * Math.max(0, (frontF - 0.35) / 0.65);
      z += 0.16 * h * w;
    }

    // NOSTRIL WINGS (tN 0.63-0.70, lateral nose)
    if (tN > 0.62 && tN < 0.71) {
      for (const side of [-1, 1]) {
        const ePhi = phi - side * 0.27;
        if (Math.abs(ePhi) < 0.14 && frontF > 0.35) {
          const h = Math.sin((tN - 0.62) / 0.09 * Math.PI);
          const w = Math.max(0, 1 - Math.abs(ePhi) / 0.14) * ((frontF - 0.35) / 0.65);
          z += 0.06 * h * w;
          x += side * 0.03 * h * w;
        }
      }
    }

    // NASOLABIAL GROOVE (tN 0.64-0.73, nasal wings to lip corner)
    if (tN > 0.63 && tN < 0.74) {
      for (const side of [-1, 1]) {
        const ePhi = phi - side * 0.33;
        if (Math.abs(ePhi) < 0.10 && frontF > 0.4) {
          const h = Math.sin((tN - 0.63) / 0.11 * Math.PI);
          const w = Math.max(0, 1 - Math.abs(ePhi) / 0.10) * ((frontF - 0.4) / 0.6);
          z -= 0.03 * h * w;
        }
      }
    }

    // PHILTRUM (tN 0.69-0.74, central groove)
    if (tN > 0.68 && tN < 0.75 && Math.abs(phi) < 0.14 && frontF > 0.55) {
      const h = Math.sin((tN - 0.68) / 0.07 * Math.PI);
      const w = Math.max(0, 1 - Math.abs(phi) / 0.14) * ((frontF - 0.55) / 0.45);
      z -= 0.028 * h * w;
    }

    // UPPER LIP (tN 0.73-0.78)
    if (tN > 0.72 && tN < 0.79) {
      const h = Math.sin((tN - 0.72) / 0.07 * Math.PI);
      const w = Math.max(0, 1 - Math.abs(phi) / 0.38) * Math.max(0, (frontF - 0.38) / 0.62);
      z += 0.052 * h * w;
    }

    // LOWER LIP (tN 0.78-0.85)
    if (tN > 0.77 && tN < 0.86) {
      const h = Math.sin((tN - 0.77) / 0.09 * Math.PI);
      const w = Math.max(0, 1 - Math.abs(phi) / 0.40) * Math.max(0, (frontF - 0.35) / 0.65);
      z += 0.068 * h * w;
    }

    // LIP CORNERS (tN 0.74-0.82)
    if (tN > 0.73 && tN < 0.83) {
      for (const side of [-1, 1]) {
        const ePhi = phi - side * 0.36;
        if (Math.abs(ePhi) < 0.09 && frontF > 0.38) {
          const h = Math.sin((tN - 0.73) / 0.10 * Math.PI);
          const w = Math.max(0, 1 - Math.abs(ePhi) / 0.09) * ((frontF - 0.38) / 0.62);
          z -= 0.022 * h * w;
        }
      }
    }

    // MENTOLABIAL FOLD (tN 0.83-0.87)
    if (tN > 0.82 && tN < 0.88 && Math.abs(phi) < 0.48 && frontF > 0.4) {
      const h = Math.sin((tN - 0.82) / 0.06 * Math.PI);
      const w = Math.max(0, 1 - Math.abs(phi) / 0.48) * ((frontF - 0.4) / 0.6);
      z -= 0.030 * h * w;
    }

    // CHIN PROJECTION (tN 0.86-0.96)
    if (tN > 0.85 && tN < 0.97) {
      const h = Math.sin((tN - 0.85) / 0.12 * Math.PI);
      const w = Math.max(0, 1 - Math.abs(phi) / 0.52) * Math.max(0, (frontF - 0.28) / 0.72);
      z += 0.062 * h * w;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

// ─────────────────────────────────────────────────────────────────
//  EAR — helical rim, concha, tragus, lobe
// ─────────────────────────────────────────────────────────────────
function Ear({ side, mat }: { side: 1 | -1; mat: THREE.Material }) {
  const sx = side;
  // Ear base position: sides of head, eye level
  return (
    <group position={[sx * 0.84, 0.08, 0.02]} rotation={[0, side * -0.2, 0]}>
      {/* Helix outer rim — flat ellipsoid */}
      <mesh material={mat} scale={[0.07, 0.14, 0.04]}>
        <sphereGeometry args={[1, 18, 14]} />
      </mesh>
      {/* Antihelix — inner ridge */}
      <mesh material={mat} position={[sx * -0.02, 0.01, 0.02]} scale={[0.035, 0.10, 0.03]}>
        <sphereGeometry args={[1, 10, 8]} />
      </mesh>
      {/* Concha — bowl */}
      <mesh position={[sx * -0.025, -0.01, 0.01]} material={mat}>
        <sphereGeometry args={[0.045, 10, 8]} />
      </mesh>
      {/* Tragus */}
      <mesh material={mat} position={[sx * -0.055, -0.02, 0.032]} scale={[0.02, 0.03, 0.018]}>
        <sphereGeometry args={[1, 8, 6]} />
      </mesh>
      {/* Lobe */}
      <mesh material={mat} position={[0, -0.14, 0.0]} scale={[0.055, 0.055, 0.04]}>
        <sphereGeometry args={[1, 10, 8]} />
      </mesh>
    </group>
  );
}

// ─────────────────────────────────────────────────────────────────
//  EYE — with eyelids, iris, pupil
// ─────────────────────────────────────────────────────────────────
function Eye({ side, showWireframe, clayMode }: { side: 1 | -1; showWireframe: boolean; clayMode: boolean }) {
  const eyeX = side * 0.295;
  const scleraColor = clayMode ? "#d0d0d0" : "#f0ebe0";
  const irisColor = clayMode ? "#888888" : "#3d5a80";
  const pupilColor = clayMode ? "#555555" : "#0a0a0a";
  const lidColor = clayMode ? "#b0b0b0" : "#b8886a";
  return (
    <group position={[eyeX, 0.20, 0.77]}>
      {/* Sclera */}
      <mesh>
        <sphereGeometry args={[0.082, 20, 16]} />
        <meshStandardMaterial color={scleraColor} roughness={clayMode ? 0.45 : 0.25} metalness={0.05} wireframe={showWireframe} />
      </mesh>
      {/* Iris */}
      <mesh position={[0, 0, 0.062]}>
        <circleGeometry args={[0.052, 24]} />
        <meshStandardMaterial color={irisColor} roughness={0.15} metalness={0.1} wireframe={showWireframe} />
      </mesh>
      {/* Pupil */}
      <mesh position={[0, 0, 0.065]}>
        <circleGeometry args={[0.028, 18]} />
        <meshStandardMaterial color={pupilColor} roughness={0.05} metalness={0.2} wireframe={showWireframe} />
      </mesh>
      {/* Highlight — only in color mode */}
      {!clayMode && (
        <mesh position={[0.016, 0.016, 0.068]}>
          <circleGeometry args={[0.008, 8]} />
          <meshStandardMaterial color="#ffffff" roughness={0} metalness={0} wireframe={false} />
        </mesh>
      )}
      {/* Upper eyelid */}
      <mesh position={[0, 0.034, 0.068]} rotation={[0.28, 0, 0]}>
        <boxGeometry args={[0.205, 0.020, 0.038]} />
        <meshStandardMaterial color={lidColor} roughness={0.7} wireframe={showWireframe} />
      </mesh>
      {/* Lower eyelid */}
      <mesh position={[0, -0.064, 0.062]} rotation={[-0.20, 0, 0]}>
        <boxGeometry args={[0.190, 0.016, 0.030]} />
        <meshStandardMaterial color={lidColor} roughness={0.72} wireframe={showWireframe} />
      </mesh>
    </group>
  );
}

// ─────────────────────────────────────────────────────────────────
//  MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────
export function HumanHead({ wireframe, showZones, selectedZone, onZoneClick, autoRotate, clayMode = false }: HumanHeadProps) {
  const groupRef = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (groupRef.current && autoRotate) {
      groupRef.current.rotation.y += dt * 0.28;
    }
  });

  const headGeo = useMemo(() => createHeadGeometry(), []);

  // Skin material — soft clay-like, slightly warm
  const skinMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: clayMode ? "#c0c0c0" : "#d4956a",
        roughness: clayMode ? 0.45 : 0.68,
        metalness: clayMode ? 0.12 : 0.05,
        wireframe,
      }),
    [wireframe, clayMode]
  );

  // Slightly darker for neck
  const neckMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: clayMode ? "#b0b0b0" : "#c4855c",
        roughness: clayMode ? 0.48 : 0.72,
        metalness: clayMode ? 0.10 : 0.03,
        wireframe,
      }),
    [wireframe, clayMode]
  );

  // Ear
  const earMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: clayMode ? "#b8b8b8" : "#cc8860",
        roughness: clayMode ? 0.46 : 0.75,
        metalness: clayMode ? 0.11 : 0.02,
        wireframe,
      }),
    [wireframe, clayMode]
  );

  // Nose+mouth
  const noseMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: clayMode ? "#b4b4b4" : "#c28560",
        roughness: clayMode ? 0.47 : 0.73,
        metalness: clayMode ? 0.10 : 0.03,
        wireframe,
      }),
    [wireframe, clayMode]
  );

  return (
    <group ref={groupRef}>
      {/* ── HEAD ── */}
      <mesh geometry={headGeo} material={skinMat} castShadow receiveShadow />

      {/* ── NECK ── */}
      <mesh castShadow material={neckMat} position={[0, -1.32, 0.05]}>
        <cylinderGeometry args={[0.215, 0.265, 0.62, 28, 2]} />
      </mesh>

      {/* ── EARS ── */}
      <Ear side={-1} mat={earMat} />
      <Ear side={1} mat={earMat} />

      {/* ── EYES ── */}
      <Eye side={-1} showWireframe={wireframe} clayMode={clayMode} />
      <Eye side={1} showWireframe={wireframe} clayMode={clayMode} />

      {/* ── EYEBROWS ── */}
      {([-1, 1] as const).map((side) => (
        <mesh key={side} position={[side * 0.285, 0.335, 0.78]} rotation={[0.12, 0, side * 0.10]} material={noseMat}>
          <boxGeometry args={[0.225, 0.024, 0.018]} />
        </mesh>
      ))}

      {/* ── NOSE (supplementary mesh on top of displaced surface) ── */}
      {/* Tip ball */}
      <mesh position={[0, -0.04, 0.92]} material={noseMat} castShadow>
        <sphereGeometry args={[0.058, 14, 12]} />
      </mesh>
      {/* Bridge */}
      <mesh position={[0, 0.11, 0.86]} rotation={[0.18, 0, 0]} material={noseMat}>
        <boxGeometry args={[0.055, 0.2, 0.06]} />
      </mesh>
      {/* Nostril wings */}
      {([-1, 1] as const).map((side) => (
        <mesh key={side} position={[side * 0.075, -0.065, 0.88]} material={noseMat} castShadow>
          <sphereGeometry args={[0.042, 12, 10]} />
        </mesh>
      ))}

      {/* ── MOUTH / LIPS ── */}
      {/* Upper lip */}
      <mesh position={[0, -0.205, 0.84]} rotation={[-0.12, 0, 0]} material={noseMat}>
        <boxGeometry args={[0.225, 0.038, 0.048]} />
      </mesh>
      {/* Lower lip — rounder, fuller */}
      <mesh position={[0, -0.258, 0.852]} rotation={[0.1, 0, 0]}>
        <sphereGeometry args={[0.068, 18, 10]} />
        <meshStandardMaterial color={clayMode ? "#adadad" : "#b86860"} roughness={clayMode ? 0.48 : 0.62} metalness={0.05} wireframe={wireframe} />
      </mesh>
      {/* Lip line */}
      <mesh position={[0, -0.218, 0.848]} rotation={[-0.02, 0, 0]}>
        <boxGeometry args={[0.21, 0.010, 0.025]} />
        <meshStandardMaterial color={clayMode ? "#909090" : "#8a4a40"} roughness={0.5} wireframe={wireframe} />
      </mesh>

      {/* ── ZONE MARKERS ── */}
      {showZones &&
        HAIR_ZONES.map((zone) => (
          <ZoneMarker key={zone.id} zone={zone} selected={selectedZone === zone.id} onClick={onZoneClick} />
        ))}
    </group>
  );
}

// ─────────────────────────────────────────────────────────────────
//  ZONE MARKER
// ─────────────────────────────────────────────────────────────────
interface ZoneMarkerProps {
  zone: ZoneData;
  selected: boolean;
  onClick: (zone: ZoneData) => void;
}

function ZoneMarker({ zone, selected, onClick }: ZoneMarkerProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (meshRef.current) {
      const pulse = Math.sin(state.clock.elapsedTime * 3.5) * 0.1 + 1.0;
      meshRef.current.scale.setScalar(selected ? pulse * 1.5 : 1.0);
    }
  });

  const emissive = useMemo(() => new THREE.Color(zone.color), [zone.color]);

  return (
    <group position={zone.position}>
      <mesh ref={meshRef} onClick={(e) => { e.stopPropagation(); onClick(zone); }}>
        <sphereGeometry args={[0.052, 14, 14]} />
        <meshStandardMaterial
          color={zone.color}
          emissive={emissive}
          emissiveIntensity={selected ? 1.0 : 0.4}
          roughness={0.15}
          metalness={0.4}
        />
      </mesh>
      {/* Glow ring */}
      <mesh>
        <sphereGeometry args={[0.074, 14, 14]} />
        <meshStandardMaterial
          color={zone.color}
          transparent
          opacity={selected ? 0.45 : 0.18}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

export { HAIR_ZONES };
export type { ZoneData };
