import { useRef, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import {
  OrbitControls,
  Environment,
  GizmoHelper,
  GizmoViewcube,
} from "@react-three/drei";
import * as THREE from "three";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";
// @ts-ignore
import * as BufferGeometryUtils from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useLampStore } from "../store";
import { LampBase } from "./LampBase";
import { CustomLampGeometry } from "./CustomLampGeometry";

interface SceneProps {
  exportRef: React.MutableRefObject<(() => void) | null>;
}

function SceneContent({ exportRef }: SceneProps) {
  const groupRef = useRef<THREE.Group>(null);
  const {
    height,
    bottomWidth,
    topWidth,
    twist,
    ridges,
    ridgeDepth,
    ridgeProfile,
    profileControl1,
    profileControl2,
    color,
    alpha,
    selectedPart,
    setDimensions,
    setSelectedPart,
  } = useLampStore();

  const updateDimensions = (object: THREE.Object3D) => {
    const box = new THREE.Box3().setFromObject(object);
    const size = new THREE.Vector3();
    box.getSize(size);
    setDimensions({
      x: Math.round(size.x),
      y: Math.round(size.y),
      z: Math.round(size.z),
    });
  };

  useEffect(() => {
    // If nothing is selected, show total dimensions
    if (!selectedPart && groupRef.current) {
      const timer = setTimeout(() => {
        if (groupRef.current) {
          updateDimensions(groupRef.current);
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [
    height,
    bottomWidth,
    topWidth,
    twist,
    ridges,
    ridgeDepth,
    ridgeProfile,
    profileControl1,
    profileControl2,
    selectedPart,
  ]);

  // Export Logic
  useEffect(() => {
    exportRef.current = () => {
      if (groupRef.current) {
        const geometries: THREE.BufferGeometry[] = [];

        groupRef.current.updateMatrixWorld(true);

        groupRef.current.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            let geometry = mesh.geometry.clone();
            geometry.applyMatrix4(mesh.matrixWorld);

            if (geometry.index) {
              geometry = geometry.toNonIndexed();
            }

            if (geometry.attributes.uv) delete geometry.attributes.uv;
            if (geometry.attributes.color) delete geometry.attributes.color;
            if (geometry.attributes.tangent) delete geometry.attributes.tangent;
            if (geometry.attributes.uv2) delete geometry.attributes.uv2;

            geometries.push(geometry);
          }
        });

        if (geometries.length > 0) {
          const mergedGeometry = BufferGeometryUtils.mergeGeometries(
            geometries,
            false,
          );

          if (mergedGeometry) {
            const mergedMesh = new THREE.Mesh(
              mergedGeometry,
              new THREE.MeshStandardMaterial(),
            );

            const exporter = new STLExporter();
            const str = exporter.parse(mergedMesh, { binary: true });
            const blob = new Blob([str], { type: "application/octet-stream" });
            const link = document.createElement("a");
            link.href = URL.createObjectURL(blob);
            link.download = "lamp_design.stl";
            link.click();

            mergedGeometry.dispose();
          }
        }
      }
    };
  }, [exportRef]);

  return (
    <>
      <OrbitControls
        makeDefault
        target={[0, height / 2, 0]}
        minDistance={10}
        maxDistance={1000}
      />
      <Environment preset="studio" />
      <GizmoHelper alignment="bottom-right" margin={[80, 80]}>
        <GizmoViewcube />
      </GizmoHelper>

      <group ref={groupRef}>
        <LampBase
          color={color}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedPart("Base");
            updateDimensions(e.eventObject);
          }}
        />
        <mesh
          position={[0, 0, 0]}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedPart("Shade");
            updateDimensions(e.eventObject);
          }}
        >
          <CustomLampGeometry
            height={isFinite(height) && height > 0 ? height : 100}
            width={
              isFinite(bottomWidth) && bottomWidth > 0 ? bottomWidth / 2 : 50
            }
            holeRadius={32}
            twist={isFinite(twist) ? twist : 0}
            ridges={isFinite(ridges) && ridges > 0 ? ridges : 8}
            ridgeDepth={isFinite(ridgeDepth) ? ridgeDepth : 5}
            profileTop={
              isFinite(topWidth) && isFinite(bottomWidth) && bottomWidth > 0
                ? topWidth / 2 / (bottomWidth / 2)
                : 0.5
            }
            profileControl1={isFinite(profileControl1) ? profileControl1 : 1.0}
            profileControl2={isFinite(profileControl2) ? profileControl2 : 0.8}
            ridgeProfile={ridgeProfile}
          />
          <meshStandardMaterial
            color={color}
            opacity={alpha}
            transparent
            side={2}
          />
        </mesh>
      </group>
    </>
  );
}

// Wrapper to provide Canvas
export function Scene({ exportRef }: SceneProps) {
  const { setSelectedPart } = useLampStore();

  return (
    <div className="w-full h-full relative">
      <Canvas
        className="h-full w-full"
        shadows
        camera={{ position: [0, 100, 250], fov: 45 }}
        onPointerMissed={() => {
          setSelectedPart(null);
        }}
      >
        <SceneContent exportRef={exportRef} />
      </Canvas>
    </div>
  );
}
