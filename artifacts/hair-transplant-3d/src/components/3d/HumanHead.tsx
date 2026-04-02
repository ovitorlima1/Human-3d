import { useRef, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

export interface ZoneData {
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

export const HAIR_ZONES: ZoneData[] = [
  {
    id: "frontal",
    name: "Zona Frontal",
    color: "#e63946",
    position: [0, 0.88, 0.36],
    description:
      "Região da testa e linha de cabelo frontal. Principal área de reconstrução da linha hairline.",
  },
  {
    id: "temporal-left",
    name: "Temporal Esquerdo",
    color: "#f4a261",
    position: [-0.55, 0.32, 0.08],
    description:
      "Região temporal esquerda, frequentemente afetada pela alopecia androgenética.",
  },
  {
    id: "temporal-right",
    name: "Temporal Direito",
    color: "#f4a261",
    position: [0.55, 0.32, 0.08],
    description:
      "Região temporal direita, frequentemente afetada pela alopecia androgenética.",
  },
  {
    id: "vertex",
    name: "Vértex",
    color: "#2a9d8f",
    position: [0, 0.96, -0.08],
    description:
      "Topo da cabeça. Área de transplante para calvície difusa ou localizada no vértice.",
  },
  {
    id: "crown",
    name: "Coroa",
    color: "#457b9d",
    position: [0, 0.62, -0.35],
    description:
      "Região posterior superior. Redemoinho natural e área de transição da coroa.",
  },
  {
    id: "donor",
    name: "Área Doadora",
    color: "#8338ec",
    position: [0, -0.14, -0.52],
    description:
      "Região occipital — principal área doadora de folículos resistentes à DHT.",
  },
];

// ─────────────────────────────────────────────────────────────────
//  MATH HELPERS
// ─────────────────────────────────────────────────────────────────
function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }
function smoothstep(t: number) { return t * t * (3 - 2 * t); }
function gauss(center: number, sigma: number, v: number) {
  return Math.exp(-((v - center) ** 2) / (sigma ** 2));
}

// ─────────────────────────────────────────────────────────────────
//  CROSS-SECTION CONTROL POINTS
//  [y, xRadius, zRadius, zOffset]
//  Coordinate convention:
//    x = right/left  (positive = character's right)
//    y = up/down     (1 = crown, -1 = chin)
//    z = front/back  (positive = toward viewer / face)
//  Parametric ring: x = sin(angle)*xr,  z = cos(angle)*zr + zo
//    angle=0   → front center of face
//    angle=π/2 → right side
//    angle=π   → back of head
// ─────────────────────────────────────────────────────────────────
const CROSS_SECTIONS: [number, number, number, number][] = [
  [1.10,  0.06,  0.06,  0.00],  // crown tip
  [0.96,  0.25,  0.24,  0.00],  // upper crown
  [0.80,  0.46,  0.43,  0.02],  // parietal upper
  [0.62,  0.55,  0.50,  0.04],  // widest parietal
  [0.42,  0.54,  0.48,  0.07],  // temple level
  [0.22,  0.51,  0.45,  0.11],  // supraorbital
  [0.02,  0.48,  0.42,  0.13],  // orbital / eye level
  [-0.16, 0.46,  0.38,  0.11],  // cheek / nose
  [-0.34, 0.47,  0.36,  0.09],  // cheekbone / upper jaw
  [-0.52, 0.43,  0.33,  0.06],  // jaw
  [-0.68, 0.34,  0.27,  0.03],  // lower jaw
  [-0.82, 0.22,  0.21,  0.01],  // chin
  [-0.94, 0.17,  0.16,  0.00],  // neck
];

function getCrossSection(y: number): [number, number, number] {
  const pts = CROSS_SECTIONS;
  if (y >= pts[0][0]) return [pts[0][1], pts[0][2], pts[0][3]];
  const last = pts[pts.length - 1];
  if (y <= last[0]) return [last[1], last[2], last[3]];
  for (let i = 0; i < pts.length - 1; i++) {
    if (y <= pts[i][0] && y >= pts[i + 1][0]) {
      const [y0, xr0, zr0, zo0] = pts[i];
      const [y1, xr1, zr1, zo1] = pts[i + 1];
      const s = smoothstep((y - y0) / (y1 - y0));
      return [lerp(xr0, xr1, s), lerp(zr0, zr1, s), lerp(zo0, zo1, s)];
    }
  }
  return [0.2, 0.2, 0];
}

// ─────────────────────────────────────────────────────────────────
//  FACIAL FEATURE DISPLACEMENT
//  Returns additional z (forward) displacement for each vertex
// ─────────────────────────────────────────────────────────────────
function computeDisplacement(px: number, py: number, angle: number): number {
  const front = Math.max(0, Math.cos(angle));   // 1=front, 0=side
  const f2 = front * front;
  const back = Math.max(0, -Math.cos(angle));   // 1=back
  const lateral = Math.abs(Math.sin(angle));    // 1=side, 0=front/back

  let dz = 0;

  // ── Supraorbital (brow ridge) ──────────────────────────────
  dz += f2 * gauss(0.26, 0.06, py) * 0.055;

  // Glabella (center of brow, slightly more pronounced)
  dz += f2 * gauss(0.24, 0.04, py) * gauss(0, 0.07, px) * 0.025;

  // ── Orbital (eye socket) recession ────────────────────────
  dz -= front * gauss(0.06, 0.07, py) * gauss(0.22, 0.08, Math.abs(px)) * 0.045;

  // ── Nasal bridge ──────────────────────────────────────────
  dz += f2 * gauss(-0.02, 0.13, py) * gauss(0, 0.09, px) * 0.070;

  // ── Nose tip ──────────────────────────────────────────────
  dz += f2 * gauss(-0.22, 0.055, py) * gauss(0, 0.11, px) * 0.125;

  // ── Nostril wings ─────────────────────────────────────────
  dz += f2 * gauss(-0.26, 0.04, py) * gauss(0.10, 0.055, Math.abs(px)) * 0.030;

  // ── Philtrum groove ───────────────────────────────────────
  dz -= f2 * gauss(-0.35, 0.04, py) * gauss(0, 0.06, px) * 0.015;

  // ── Upper lip ─────────────────────────────────────────────
  dz += f2 * gauss(-0.41, 0.04, py) * gauss(0, 0.15, px) * 0.038;

  // ── Lower lip ─────────────────────────────────────────────
  dz += f2 * gauss(-0.49, 0.042, py) * gauss(0, 0.15, px) * 0.044;

  // ── Mentolabial groove ────────────────────────────────────
  dz -= f2 * gauss(-0.56, 0.03, py) * gauss(0, 0.13, px) * 0.026;

  // ── Chin ──────────────────────────────────────────────────
  dz += f2 * gauss(-0.67, 0.07, py) * gauss(0, 0.15, px) * 0.042;

  // ── Zygomatic (cheekbone) protrusion ──────────────────────
  dz += front * lateral * gauss(-0.28, 0.10, py) * 0.022;

  // ── Temporal depression ───────────────────────────────────
  dz -= front * lateral * gauss(0.32, 0.10, py) * 0.018;

  // ── Occipital protrusion ──────────────────────────────────
  dz += back * back * gauss(-0.10, 0.16, py) * 0.040;

  // ── Nasal-labial groove ───────────────────────────────────
  dz -= f2 * gauss(-0.32, 0.06, py) * gauss(0.15, 0.05, Math.abs(px)) * 0.018;

  return dz;
}

function createHeadGeometry(): THREE.BufferGeometry {
  const H = 72; // horizontal segments (around)
  const V = 56; // vertical segments (top to bottom)
  const yTop = 1.10;
  const yBot = -0.94;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let vi = 0; vi <= V; vi++) {
    const tv = vi / V;
    const y = lerp(yTop, yBot, tv);
    const [xr, zr, zo] = getCrossSection(y);

    for (let ui = 0; ui <= H; ui++) {
      const tu = ui / H;
      const angle = tu * Math.PI * 2;
      const bx = Math.sin(angle) * xr;
      const bz = Math.cos(angle) * zr + zo;
      const dz = computeDisplacement(bx, y, angle);
      positions.push(bx, y, bz + dz);
      uvs.push(tu, tv);
    }
  }

  for (let vi = 0; vi < V; vi++) {
    for (let ui = 0; ui < H; ui++) {
      const a = vi * (H + 1) + ui;
      const b = a + 1;
      const c = (vi + 1) * (H + 1) + ui;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ─────────────────────────────────────────────────────────────────
//  EYE COMPONENT
// ─────────────────────────────────────────────────────────────────
function Eye({
  side,
  wire,
  clay,
}: {
  side: 1 | -1;
  wire: boolean;
  clay: boolean;
}) {
  const ex = side * 0.22;
  const ey = 0.06;
  const ez = 0.47;

  const scleraColor = clay ? "#c8c8c8" : "#ede8dd";
  const irisColor   = clay ? "#808080" : "#3a5980";
  const pupilColor  = clay ? "#505050" : "#090909";
  const lidColor    = clay ? "#aaaaaa" : "#b07560";

  return (
    <group position={[ex, ey, ez]}>
      {/* Sclera */}
      <mesh>
        <sphereGeometry args={[0.065, 22, 18]} />
        <meshStandardMaterial
          color={scleraColor}
          roughness={clay ? 0.5 : 0.2}
          metalness={0.04}
          wireframe={wire}
        />
      </mesh>
      {/* Iris */}
      <mesh position={[0, 0, 0.055]}>
        <circleGeometry args={[0.040, 28]} />
        <meshStandardMaterial color={irisColor} roughness={0.15} wireframe={wire} />
      </mesh>
      {/* Pupil */}
      <mesh position={[0, 0, 0.058]}>
        <circleGeometry args={[0.022, 18]} />
        <meshStandardMaterial color={pupilColor} roughness={0.05} wireframe={wire} />
      </mesh>
      {!clay && (
        <mesh position={[0.012, 0.012, 0.060]}>
          <circleGeometry args={[0.006, 8]} />
          <meshStandardMaterial color="#ffffff" roughness={0} />
        </mesh>
      )}
      {/* Upper lid */}
      <mesh position={[0, 0.030, 0.058]} rotation={[0.25, 0, 0]}>
        <boxGeometry args={[0.175, 0.016, 0.028]} />
        <meshStandardMaterial color={lidColor} roughness={0.7} wireframe={wire} />
      </mesh>
      {/* Lower lid */}
      <mesh position={[0, -0.056, 0.053]} rotation={[-0.18, 0, 0]}>
        <boxGeometry args={[0.165, 0.013, 0.022]} />
        <meshStandardMaterial color={lidColor} roughness={0.72} wireframe={wire} />
      </mesh>
    </group>
  );
}

// ─────────────────────────────────────────────────────────────────
//  EAR COMPONENT
// ─────────────────────────────────────────────────────────────────
function Ear({ side, mat }: { side: 1 | -1; mat: THREE.Material }) {
  const ex = side * 0.50;
  return (
    <group position={[ex, 0.04, 0.06]} rotation={[0, side * 0.12, side * 0.06]}>
      {/* Auricle outer rim */}
      <mesh material={mat}>
        <torusGeometry args={[0.085, 0.025, 8, 22, Math.PI * 1.65]} />
      </mesh>
      {/* Ear concha (bowl) */}
      <mesh material={mat} position={[0, 0, 0.010]}>
        <sphereGeometry args={[0.062, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
      </mesh>
      {/* Tragus */}
      <mesh material={mat} position={[side * -0.038, -0.024, 0.018]}>
        <sphereGeometry args={[0.022, 8, 6]} />
      </mesh>
      {/* Lobe */}
      <mesh material={mat} position={[0, -0.118, 0.010]}>
        <sphereGeometry args={[0.030, 10, 8]} />
      </mesh>
    </group>
  );
}

// ─────────────────────────────────────────────────────────────────
//  NECK
// ─────────────────────────────────────────────────────────────────
function Neck({ mat }: { mat: THREE.Material }) {
  return (
    <mesh material={mat} position={[0, -1.14, 0.0]}>
      <cylinderGeometry args={[0.155, 0.180, 0.42, 28]} />
    </mesh>
  );
}

// ─────────────────────────────────────────────────────────────────
//  ZONE MARKER
// ─────────────────────────────────────────────────────────────────
function ZoneMarker({
  zone,
  selected,
  onClick,
}: {
  zone: ZoneData;
  selected: boolean;
  onClick: () => void;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (meshRef.current) {
      const t = clock.getElapsedTime();
      const s = 1 + 0.18 * Math.sin(t * 2.4 + zone.position[0]);
      meshRef.current.scale.setScalar(s);
      const mat = meshRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = selected ? 1.2 + 0.5 * Math.sin(t * 3) : 0.5 + 0.3 * Math.sin(t * 2);
    }
  });

  return (
    <mesh
      ref={meshRef}
      position={zone.position}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
    >
      <sphereGeometry args={[selected ? 0.055 : 0.042, 14, 10]} />
      <meshStandardMaterial
        color={zone.color}
        emissive={zone.color}
        emissiveIntensity={0.6}
        roughness={0.3}
        metalness={0.2}
      />
    </mesh>
  );
}

// ─────────────────────────────────────────────────────────────────
//  MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────
export function HumanHead({
  wireframe,
  showZones,
  selectedZone,
  onZoneClick,
  autoRotate,
  clayMode = false,
}: HumanHeadProps) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, dt) => {
    if (groupRef.current && autoRotate) {
      groupRef.current.rotation.y += dt * 0.28;
    }
  });

  const headGeo = useMemo(() => createHeadGeometry(), []);

  const skinColor  = clayMode ? "#bfbfbf" : "#c8845a";
  const skinRough  = clayMode ? 0.42 : 0.65;
  const skinMetal  = clayMode ? 0.12 : 0.04;

  const skinMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: skinColor,
        roughness: skinRough,
        metalness: skinMetal,
        wireframe,
      }),
    [skinColor, skinRough, skinMetal, wireframe]
  );

  const neckMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: clayMode ? "#b5b5b5" : "#b8734e",
        roughness: clayMode ? 0.45 : 0.68,
        metalness: clayMode ? 0.10 : 0.03,
        wireframe,
      }),
    [clayMode, wireframe]
  );

  const earMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: clayMode ? "#b8b8b8" : "#be7a58",
        roughness: clayMode ? 0.44 : 0.70,
        metalness: clayMode ? 0.10 : 0.03,
        wireframe,
      }),
    [clayMode, wireframe]
  );

  return (
    <group ref={groupRef}>
      {/* ── HEAD MESH ── */}
      <mesh geometry={headGeo} material={skinMat} castShadow receiveShadow />

      {/* ── EARS ── */}
      <Ear side={1}  mat={earMat} />
      <Ear side={-1} mat={earMat} />

      {/* ── EYES ── */}
      <Eye side={1}  wire={wireframe} clay={clayMode} />
      <Eye side={-1} wire={wireframe} clay={clayMode} />

      {/* ── EYEBROWS ── */}
      {([1, -1] as const).map((side) => (
        <group key={side} position={[side * 0.215, 0.175, 0.505]} rotation={[0.15, side * -0.12, side * 0.08]}>
          <mesh>
            <boxGeometry args={[0.150, 0.018, 0.020]} />
            <meshStandardMaterial
              color={clayMode ? "#999999" : "#5a3820"}
              roughness={0.8}
              wireframe={wireframe}
            />
          </mesh>
        </group>
      ))}

      {/* ── NECK ── */}
      <Neck mat={neckMat} />

      {/* ── ZONE MARKERS ── */}
      {showZones &&
        HAIR_ZONES.map((zone) => (
          <ZoneMarker
            key={zone.id}
            zone={zone}
            selected={selectedZone === zone.id}
            onClick={() => onZoneClick(zone)}
          />
        ))}
    </group>
  );
}
