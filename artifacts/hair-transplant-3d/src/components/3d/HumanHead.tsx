import { useRef, useEffect, useMemo, MutableRefObject } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { HeadPose } from "@/hooks/useFaceTracking";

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
  poseRef?: MutableRefObject<HeadPose | null>;
}

// Model bounding box (raw): x[-1.93,1.93] y[-1.41,2.44] z[-0.40,4.66]
// Applied scale=0.52, position offset to center: y-=0.27, z-=1.11
// World positions below are already in the centered+scaled coordinate space
export const HAIR_ZONES: ZoneData[] = [
  {
    id: "frontal",
    name: "Zona Frontal",
    color: "#e63946",
    position: [0, 0.82, 0.98],
    description:
      "Região da testa e linha de cabelo frontal. Principal área de reconstrução da linha hairline.",
  },
  {
    id: "temporal-left",
    name: "Temporal Esquerdo",
    color: "#f4a261",
    position: [-0.92, 0.42, -0.06],
    description:
      "Região temporal esquerda, frequentemente afetada pela alopecia androgenética.",
  },
  {
    id: "temporal-right",
    name: "Temporal Direito",
    color: "#f4a261",
    position: [0.92, 0.42, -0.06],
    description:
      "Região temporal direita, frequentemente afetada pela alopecia androgenética.",
  },
  {
    id: "vertex",
    name: "Vértex",
    color: "#2a9d8f",
    position: [0, 0.98, -0.02],
    description:
      "Topo da cabeça. Área de transplante para calvície difusa ou localizada no vértice.",
  },
  {
    id: "crown",
    name: "Coroa",
    color: "#457b9d",
    position: [0, 0.84, -0.84],
    description:
      "Região posterior superior. Redemoinho natural e área de transição da coroa.",
  },
  {
    id: "donor",
    name: "Área Doadora",
    color: "#8338ec",
    position: [0, 0.06, -1.20],
    description:
      "Região occipital — principal área doadora de folículos resistentes à DHT.",
  },
];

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
      mat.emissiveIntensity =
        selected
          ? 1.2 + 0.5 * Math.sin(t * 3)
          : 0.5 + 0.3 * Math.sin(t * 2);
    }
  });

  return (
    <mesh
      ref={meshRef}
      position={zone.position}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <sphereGeometry args={[selected ? 0.090 : 0.068, 14, 10]} />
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
const SMOOTH = 0.14; // lerp factor — lower = smoother / more lag

export function HumanHead({
  wireframe,
  showZones,
  selectedZone,
  onZoneClick,
  autoRotate,
  clayMode = false,
  poseRef,
}: HumanHeadProps) {
  const groupRef = useRef<THREE.Group>(null);
  const { scene } = useGLTF("/male_head.glb");

  // Clone the scene so we don't mutate the cached original
  const clonedScene = useMemo(() => scene.clone(true), [scene]);

  // Animation frame: auto-rotate OR face-tracking
  useFrame((_, dt) => {
    if (!groupRef.current) return;
    const group = groupRef.current;

    if (poseRef?.current) {
      // Face tracking mode — smoothly lerp toward detected pose
      const { pitch, yaw, roll } = poseRef.current;
      group.rotation.x += (pitch - group.rotation.x) * SMOOTH;
      group.rotation.y += (yaw   - group.rotation.y) * SMOOTH;
      group.rotation.z += (roll  - group.rotation.z) * SMOOTH;
    } else if (autoRotate) {
      group.rotation.y += dt * 0.28;
    }
  });

  // Apply material overrides whenever clayMode or wireframe changes
  useEffect(() => {
    clonedScene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;

      const origMats = Array.isArray(child.material)
        ? child.material
        : [child.material];

      const newMats = origMats.map((mat: THREE.Material) => {
        const m = (mat as THREE.MeshStandardMaterial).clone() as THREE.MeshStandardMaterial;

        if (clayMode) {
          m.color.set("#c0bfbe");
          m.roughness = 0.40;
          m.metalness = 0.14;
          m.map = null;
          m.normalMap = null;
          m.vertexColors = false;
        } else {
          // Model uses near-white vertex colors — override with warm skin tone
          m.color.set("#c07050");
          m.roughness = 0.62;
          m.metalness = 0.04;
          m.vertexColors = false;
        }

        m.wireframe = wireframe;
        m.needsUpdate = true;
        return m;
      });

      child.material = Array.isArray(child.material) ? newMats : newMats[0];
      child.castShadow = true;
      child.receiveShadow = true;
    });
  }, [clonedScene, clayMode, wireframe]);

  return (
    <group ref={groupRef}>
      {/* scale=0.52 normalizes head to ~2 units tall; position offsets center the bounding box */}
      <primitive
        object={clonedScene}
        scale={[0.52, 0.52, 0.52]}
        position={[0, -0.27, -1.11]}
      />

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

// Preload for instant display
useGLTF.preload("/male_head.glb");
