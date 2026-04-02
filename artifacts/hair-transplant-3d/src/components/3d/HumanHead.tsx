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
}

const HAIR_ZONES: ZoneData[] = [
  {
    id: "frontal",
    name: "Zona Frontal",
    color: "#ef4444",
    position: [0, 1.18, 0.72],
    description: "Linha frontal de implantacao capilar. Area critica para resultados naturais.",
  },
  {
    id: "temporal-left",
    name: "Regiao Temporal Esquerda",
    color: "#f97316",
    position: [-0.78, 1.0, 0.3],
    description: "Angulo de implantacao ~30-45 graus. Importante para enquadramento facial.",
  },
  {
    id: "temporal-right",
    name: "Regiao Temporal Direita",
    color: "#f97316",
    position: [0.78, 1.0, 0.3],
    description: "Angulo de implantacao ~30-45 graus. Espelhamento simetrico da regiao esquerda.",
  },
  {
    id: "vertex",
    name: "Vertice (Topo)",
    color: "#8b5cf6",
    position: [0, 1.52, -0.05],
    description: "Area de implantacao central superior. Padrao espiral de crescimento.",
  },
  {
    id: "crown",
    name: "Coroa",
    color: "#06b6d4",
    position: [0, 1.3, -0.55],
    description: "Regiao da coroa posterior. Padrao de implantacao radial.",
  },
  {
    id: "donor",
    name: "Area Doadora",
    color: "#22c55e",
    position: [0, 0.3, -1.05],
    description: "Zona de extracao de foliculos (occipital). Resistente a DHT.",
  },
];

// Creates a realistic human skull/head shape by deforming a sphere
function createHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 64, 64);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const count = pos.count;

  for (let i = 0; i < count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Normalize to get spherical coordinates
    const r = Math.sqrt(x * x + y * y + z * z);
    const theta = Math.atan2(Math.sqrt(x * x + z * z), y); // polar angle from top
    const phi = Math.atan2(z, x); // azimuthal

    // t = 0 at top, 1 at bottom
    const t = (y + 1) / 2; // 0=bottom, 1=top
    const tNorm = Math.max(0, Math.min(1, t));

    // --- HEAD SHAPE ---
    // Overall ellipsoid: taller than wide, slightly narrower in front-back
    let sx = 0.82; // left-right
    let sy = 1.0;  // up-down
    let sz = 0.88; // front-back

    // Skull: widen the upper cranium
    if (tNorm > 0.5) {
      const craniumBulge = Math.sin((tNorm - 0.5) * Math.PI);
      sx += 0.06 * craniumBulge;
      sz += 0.04 * craniumBulge;
    }

    // Forehead: push forward slightly in the upper front
    if (tNorm > 0.55 && z > 0) {
      const foreheadFactor = Math.pow((tNorm - 0.55) / 0.45, 0.5) * (z / 1.0);
      z += 0.08 * Math.max(0, foreheadFactor) * Math.max(0, z);
    }

    // Occiput (back of head) — bulge posteriorly around mid-height
    if (tNorm > 0.3 && tNorm < 0.65 && z < -0.3) {
      const occFactor = Math.sin((tNorm - 0.3) / 0.35 * Math.PI);
      z -= 0.12 * occFactor;
    }

    // Jaw / chin narrowing — lower 35% narrows toward chin
    if (tNorm < 0.35) {
      const jawT = tNorm / 0.35; // 0=chin, 1=jaw line
      // Jaw widens slightly then narrows to chin
      const jawWidthX = jawT < 0.5
        ? 0.55 + jawT * 0.5  // narrow chin to widening jaw
        : 0.8;               // jawline width
      const jawWidthZ = jawT < 0.5
        ? 0.45 + jawT * 0.4
        : 0.65;
      sx = jawWidthX;
      sz = jawWidthZ;
      // Chin point: push forward
      if (z > 0.2) {
        z += 0.05 * (1 - jawT) * (z / 1.0);
      }
    }

    // Temples: slightly indent around eye level
    if (tNorm > 0.4 && tNorm < 0.58) {
      const templeFactor = 1 - Math.sin((tNorm - 0.4) / 0.18 * Math.PI);
      sx -= 0.04 * templeFactor;
    }

    // Cheekbones: widen slightly below temples
    if (tNorm > 0.3 && tNorm < 0.48) {
      const cheekFactor = Math.sin((tNorm - 0.3) / 0.18 * Math.PI);
      sx += 0.05 * cheekFactor;
    }

    // Apply the scaling
    x = x * sx;
    y = y * sy;
    z = z * sz;

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

function createNeckGeometry(): THREE.BufferGeometry {
  // Tapered neck cylinder
  const geo = new THREE.CylinderGeometry(0.2, 0.25, 0.6, 24, 1);
  return geo;
}

function NoseShape({ wireframe }: { wireframe: boolean }) {
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#c49a6c",
        roughness: 0.8,
        metalness: 0.0,
        wireframe,
      }),
    [wireframe]
  );

  return (
    <group position={[0, 0.05, 0.82]}>
      {/* Nose bridge */}
      <mesh material={mat}>
        <boxGeometry args={[0.065, 0.22, 0.05]} />
      </mesh>
      {/* Nose tip */}
      <mesh position={[0, -0.12, 0.04]} material={mat}>
        <sphereGeometry args={[0.055, 10, 8]} />
      </mesh>
      {/* Left nostril wing */}
      <mesh position={[-0.075, -0.14, 0.02]} material={mat}>
        <sphereGeometry args={[0.04, 8, 7]} />
      </mesh>
      {/* Right nostril wing */}
      <mesh position={[0.075, -0.14, 0.02]} material={mat}>
        <sphereGeometry args={[0.04, 8, 7]} />
      </mesh>
    </group>
  );
}

function EarShape({ side, wireframe }: { side: -1 | 1; wireframe: boolean }) {
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#c49a6c",
        roughness: 0.85,
        metalness: 0.0,
        wireframe,
      }),
    [wireframe]
  );

  const x = side * 0.845;
  return (
    <group position={[x, 0.02, 0.04]}>
      {/* Outer ear (helix) - ellipsoid */}
      <mesh material={mat}>
        <sphereGeometry args={[0.11, 12, 10]} />
      </mesh>
      {/* Inner ear canal indentation — slightly darker */}
      <mesh position={[side * 0.04, 0, 0.04]} material={mat}>
        <sphereGeometry args={[0.055, 8, 8]} />
      </mesh>
      {/* Earlobe */}
      <mesh position={[0, -0.12, 0]} material={mat}>
        <sphereGeometry args={[0.048, 8, 8]} />
      </mesh>
    </group>
  );
}

function EyeShape({ side, wireframe }: { side: -1 | 1; wireframe: boolean }) {
  const scleraMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#f8f0e8",
        roughness: 0.3,
        metalness: 0.05,
        wireframe,
      }),
    [wireframe]
  );
  const irisMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#3d5a80",
        roughness: 0.2,
        metalness: 0.1,
        wireframe,
      }),
    [wireframe]
  );
  const pupilMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#111111",
        roughness: 0.1,
        metalness: 0.2,
        wireframe,
      }),
    [wireframe]
  );
  const lidMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#c08862",
        roughness: 0.75,
        metalness: 0.0,
        wireframe,
      }),
    [wireframe]
  );

  const x = side * 0.285;
  return (
    <group position={[x, 0.19, 0.73]}>
      {/* Eyeball */}
      <mesh material={scleraMat}>
        <sphereGeometry args={[0.085, 14, 12]} />
      </mesh>
      {/* Iris */}
      <mesh position={[0, 0, 0.065]} material={irisMat}>
        <circleGeometry args={[0.05, 16]} />
      </mesh>
      {/* Pupil */}
      <mesh position={[0, 0, 0.068]} material={pupilMat}>
        <circleGeometry args={[0.027, 14]} />
      </mesh>
      {/* Upper eyelid */}
      <mesh position={[0, 0.025, 0.07]} rotation={[0.2, 0, 0]} material={lidMat}>
        <boxGeometry args={[0.2, 0.022, 0.04]} />
      </mesh>
      {/* Lower eyelid */}
      <mesh position={[0, -0.062, 0.065]} rotation={[-0.15, 0, 0]} material={lidMat}>
        <boxGeometry args={[0.18, 0.018, 0.03]} />
      </mesh>
    </group>
  );
}

function EyebrowShape({ side, wireframe }: { side: -1 | 1; wireframe: boolean }) {
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#5c3d2e",
        roughness: 0.9,
        wireframe,
      }),
    [wireframe]
  );
  const x = side * 0.285;
  const xTilt = side * 0.03;
  return (
    <group position={[x, 0.32, 0.77]}>
      <mesh rotation={[0.1, 0, xTilt]} material={mat}>
        <boxGeometry args={[0.22, 0.028, 0.02]} />
      </mesh>
    </group>
  );
}

function MouthShape({ wireframe }: { wireframe: boolean }) {
  const lipMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#b56a58",
        roughness: 0.6,
        metalness: 0.05,
        wireframe,
      }),
    [wireframe]
  );
  return (
    <group position={[0, -0.2, 0.75]}>
      {/* Upper lip */}
      <mesh position={[0, 0.022, 0]} material={lipMat}>
        <boxGeometry args={[0.22, 0.04, 0.04]} />
      </mesh>
      {/* Lower lip — slightly fuller */}
      <mesh position={[0, -0.032, 0.005]} material={lipMat}>
        <sphereGeometry args={[0.065, 12, 8]} />
      </mesh>
      {/* Mouth line */}
      <mesh position={[0, 0.0, 0.02]}>
        <boxGeometry args={[0.2, 0.01, 0.01]} />
        <meshStandardMaterial color="#7a3d30" wireframe={wireframe} />
      </mesh>
    </group>
  );
}

export function HumanHead({
  wireframe,
  showZones,
  selectedZone,
  onZoneClick,
  autoRotate,
}: HumanHeadProps) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (groupRef.current && autoRotate) {
      groupRef.current.rotation.y += delta * 0.3;
    }
  });

  const headGeo = useMemo(() => createHeadGeometry(), []);
  const neckGeo = useMemo(() => createNeckGeometry(), []);

  const skinMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#d4956a",
        roughness: 0.72,
        metalness: 0.04,
        wireframe,
      }),
    [wireframe]
  );

  const neckMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#c88a60",
        roughness: 0.76,
        metalness: 0.02,
        wireframe,
      }),
    [wireframe]
  );

  return (
    <group ref={groupRef}>
      {/* Main head */}
      <mesh geometry={headGeo} material={skinMat} castShadow receiveShadow />

      {/* Neck */}
      <mesh geometry={neckGeo} material={neckMat} position={[0, -1.28, 0.04]} castShadow />

      {/* Ears */}
      <EarShape side={-1} wireframe={wireframe} />
      <EarShape side={1} wireframe={wireframe} />

      {/* Eyes */}
      <EyeShape side={-1} wireframe={wireframe} />
      <EyeShape side={1} wireframe={wireframe} />

      {/* Eyebrows */}
      <EyebrowShape side={-1} wireframe={wireframe} />
      <EyebrowShape side={1} wireframe={wireframe} />

      {/* Nose */}
      <NoseShape wireframe={wireframe} />

      {/* Mouth */}
      <MouthShape wireframe={wireframe} />

      {/* Zone markers */}
      {showZones &&
        HAIR_ZONES.map((zone) => (
          <ZoneMarker
            key={zone.id}
            zone={zone}
            selected={selectedZone === zone.id}
            onClick={onZoneClick}
          />
        ))}
    </group>
  );
}

interface ZoneMarkerProps {
  zone: ZoneData;
  selected: boolean;
  onClick: (zone: ZoneData) => void;
}

function ZoneMarker({ zone, selected, onClick }: ZoneMarkerProps) {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (meshRef.current) {
      const pulse = Math.sin(state.clock.elapsedTime * 3) * 0.08 + 1.0;
      meshRef.current.scale.setScalar(selected ? pulse * 1.4 : 1.0);
    }
  });

  const color = new THREE.Color(zone.color);

  return (
    <group position={zone.position}>
      <mesh
        ref={meshRef}
        onClick={(e) => {
          e.stopPropagation();
          onClick(zone);
        }}
      >
        <sphereGeometry args={[0.055, 12, 12]} />
        <meshStandardMaterial
          color={zone.color}
          emissive={color}
          emissiveIntensity={selected ? 0.9 : 0.35}
          roughness={0.2}
          metalness={0.3}
        />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.075, 12, 12]} />
        <meshStandardMaterial
          color={zone.color}
          transparent
          opacity={selected ? 0.4 : 0.15}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

export { HAIR_ZONES };
export type { ZoneData };
