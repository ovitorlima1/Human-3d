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
    position: [0, 1.15, 0.75],
    description: "Linha frontal de implantação capilar. Área crítica para resultados naturais."
  },
  {
    id: "temporal-left",
    name: "Região Temporal Esquerda",
    color: "#f97316",
    position: [-0.85, 0.95, 0.35],
    description: "Ângulo de implantação ~30-45°. Importante para enquadramento facial."
  },
  {
    id: "temporal-right",
    name: "Região Temporal Direita",
    color: "#f97316",
    position: [0.85, 0.95, 0.35],
    description: "Ângulo de implantação ~30-45°. Espelhamento simétrico da região esquerda."
  },
  {
    id: "vertex",
    name: "Vértice (Topo)",
    color: "#8b5cf6",
    position: [0, 1.45, -0.1],
    description: "Área de implantação central superior. Padrão espiral de crescimento."
  },
  {
    id: "crown",
    name: "Coroa",
    color: "#06b6d4",
    position: [0, 1.3, -0.55],
    description: "Região da coroa posterior. Padrão de implantação radial."
  },
  {
    id: "donor",
    name: "Área Doadora",
    color: "#22c55e",
    position: [0, 0.35, -1.0],
    description: "Zona de extração de folículos (occipital). Resistente à DHT."
  }
];

function HeadGeometry({ wireframe }: { wireframe: boolean }) {
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();

    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];

    const addFace = (
      v0: [number, number, number],
      v1: [number, number, number],
      v2: [number, number, number]
    ) => {
      const startIdx = positions.length / 3;

      const edge1 = new THREE.Vector3(v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]);
      const edge2 = new THREE.Vector3(v2[0] - v0[0], v2[1] - v0[1], v2[2] - v0[2]);
      const normal = edge1.cross(edge2).normalize();

      [v0, v1, v2].forEach(v => {
        positions.push(v[0], v[1], v[2]);
        normals.push(normal.x, normal.y, normal.z);
      });

      indices.push(startIdx, startIdx + 1, startIdx + 2);
    };

    const sphereGeo = new THREE.SphereGeometry(0.9, 32, 32);
    const posAttr = sphereGeo.attributes.position;
    const normAttr = sphereGeo.attributes.normal;
    const idxAttr = sphereGeo.index;

    const basePositions: number[] = [];
    const baseNormals: number[] = [];

    for (let i = 0; i < posAttr.count; i++) {
      let x = posAttr.getX(i);
      let y = posAttr.getY(i);
      let z = posAttr.getZ(i);

      if (y < -0.3) {
        y *= 0.85;
        if (z > 0) z *= 1.05;
        else z *= 0.95;
      }

      if (y > 0.2 && z > 0.3) {
        z += 0.1 * Math.exp(-2 * (y - 0.5) * (y - 0.5));
      }

      if (y < -0.1 && z > 0.2) {
        y -= 0.08;
        z += 0.1;
      }

      if (y > 0.3) {
        x *= (1 + 0.05 * Math.sin(y * 3));
      }

      basePositions.push(x, y, z);
      baseNormals.push(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
    }

    const mergedGeo = new THREE.BufferGeometry();
    mergedGeo.setAttribute("position", new THREE.Float32BufferAttribute(basePositions, 3));
    mergedGeo.setAttribute("normal", new THREE.Float32BufferAttribute(baseNormals, 3));
    if (idxAttr) mergedGeo.setIndex(idxAttr);
    mergedGeo.computeVertexNormals();

    return mergedGeo;
  }, []);

  const neckGeometry = useMemo(() => new THREE.CylinderGeometry(0.22, 0.26, 0.5, 16), []);
  const earGeometry = useMemo(() => new THREE.SphereGeometry(0.12, 12, 10), []);
  const eyeSocketGeo = useMemo(() => new THREE.SphereGeometry(0.08, 8, 8), []);
  const noseGeo = useMemo(() => new THREE.ConeGeometry(0.07, 0.18, 8), []);

  const skinMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#d4a574",
        roughness: 0.75,
        metalness: 0.05,
        wireframe,
        side: THREE.FrontSide,
      }),
    [wireframe]
  );

  const darkMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#b8896a",
        roughness: 0.8,
        metalness: 0.0,
        wireframe,
      }),
    [wireframe]
  );

  return (
    <group position={[0, 0, 0]}>
      <mesh geometry={geometry} material={skinMaterial} castShadow receiveShadow />

      <mesh geometry={neckGeometry} material={skinMaterial} position={[0, -1.15, 0]} castShadow />

      <mesh geometry={earGeometry} material={skinMaterial} position={[-0.92, -0.08, 0.05]} castShadow>
        <meshStandardMaterial color="#c9956a" roughness={0.8} wireframe={wireframe} />
      </mesh>
      <mesh geometry={earGeometry} material={skinMaterial} position={[0.92, -0.08, 0.05]} castShadow>
        <meshStandardMaterial color="#c9956a" roughness={0.8} wireframe={wireframe} />
      </mesh>

      <mesh position={[-0.28, 0.12, 0.82]}>
        <sphereGeometry args={[0.09, 10, 10]} />
        <meshStandardMaterial color="#f5f0e8" roughness={0.3} wireframe={wireframe} />
      </mesh>
      <mesh position={[0.28, 0.12, 0.82]}>
        <sphereGeometry args={[0.09, 10, 10]} />
        <meshStandardMaterial color="#f5f0e8" roughness={0.3} wireframe={wireframe} />
      </mesh>

      <mesh position={[-0.28, 0.12, 0.895]}>
        <sphereGeometry args={[0.055, 8, 8]} />
        <meshStandardMaterial color="#5c4033" roughness={0.2} metalness={0.1} wireframe={wireframe} />
      </mesh>
      <mesh position={[0.28, 0.12, 0.895]}>
        <sphereGeometry args={[0.055, 8, 8]} />
        <meshStandardMaterial color="#5c4033" roughness={0.2} metalness={0.1} wireframe={wireframe} />
      </mesh>

      <mesh position={[0, -0.05, 0.91]} rotation={[Math.PI / 2 + 0.3, 0, 0]}>
        <coneGeometry args={[0.07, 0.18, 8]} />
        <meshStandardMaterial color="#c08060" roughness={0.8} wireframe={wireframe} />
      </mesh>

      <mesh position={[0, -0.3, 0.82]}>
        <sphereGeometry args={[0.15, 10, 6]} />
        <meshStandardMaterial color="#c08060" roughness={0.7} wireframe={wireframe} />
      </mesh>
    </group>
  );
}

export function HumanHead({ wireframe, showZones, selectedZone, onZoneClick, autoRotate }: HumanHeadProps) {
  const groupRef = useRef<THREE.Group>(null);
  const rotationRef = useRef(0);

  useFrame((_, delta) => {
    if (groupRef.current && autoRotate) {
      groupRef.current.rotation.y += delta * 0.3;
      rotationRef.current += delta * 0.3;
    }
  });

  return (
    <group ref={groupRef}>
      <HeadGeometry wireframe={wireframe} />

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
        <sphereGeometry args={[0.06, 12, 12]} />
        <meshStandardMaterial
          color={zone.color}
          emissive={color}
          emissiveIntensity={selected ? 0.8 : 0.3}
          roughness={0.2}
          metalness={0.3}
        />
      </mesh>

      <mesh>
        <sphereGeometry args={[0.08, 12, 12]} />
        <meshStandardMaterial
          color={zone.color}
          transparent
          opacity={selected ? 0.35 : 0.15}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

export { HAIR_ZONES };
export type { ZoneData };
