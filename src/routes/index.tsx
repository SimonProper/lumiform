import { createFileRoute } from "@tanstack/react-router";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Environment } from "@react-three/drei";

export const Route = createFileRoute("/")({
  component: App,
});

import { useRef } from "react";
import * as THREE from "three";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";
import { CustomLampGeometry } from "../components/CustomLampGeometry";
import { useControls } from "leva";

import { LampBase } from "../components/LampBase";

function App() {
  const groupRef = useRef<THREE.Group>(null);
  const {
    height,
    twist,
    ridges,
    ridgeDepth,
    profileTop,
    profileControl1,
    profileControl2,
    bottomWidth,
    color,
    alpha,
  } = useControls({
    height: { value: 100, min: 50, max: 400, step: 1 }, // Height in mm
    // Width is now fixed to 32mm radius (64mm dia) to match the base
    twist: { value: Math.PI * 2, min: 0, max: Math.PI * 6, step: 0.1 },
    ridges: { value: 8, min: 2, max: 20, step: 1 },
    ridgeDepth: { value: 5, min: 0, max: 20, step: 0.5 }, // Depth in mm
    profileTop: { value: 0.5, min: 0, max: 4, step: 0.05 }, // Increased max
    profileControl1: { value: 1.0, min: 0, max: 4, step: 0.05 }, // Reduced default
    profileControl2: { value: 0.8, min: 0, max: 4, step: 0.05 }, // Increased max
    bottomWidth: { value: 100, min: 100, max: 200, step: 1 }, // Diameter of the bottom flange
    color: { value: "#ff69b4" }, // Pink default, user can pick any color
    alpha: { value: 1, min: 0, max: 1, step: 0.01 }, // Opacity control (1 = opaque)
  });

  const handleExport = () => {
    if (groupRef.current) {
      const exporter = new STLExporter();
      const str = exporter.parse(groupRef.current, { binary: true });
      const blob = new Blob([str], { type: "application/octet-stream" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "lamp_design.stl";
      link.click();
    }
  };

  return (
    <div id="canvas-container" className="size-full">
      <div className="absolute top-4 left-4 z-10">
        <button
          onClick={handleExport}
          className="bg-white text-black px-4 py-2 rounded shadow hover:bg-gray-100 cursor-pointer font-bold"
        >
          Export STL
        </button>
      </div>
      <Canvas
        className="h-full w-full"
        shadows
        camera={{ position: [0, height, height * 2.5], fov: 45 }}
      >
        <OrbitControls
          makeDefault
          target={[0, height / 2, 0]}
          minDistance={10}
          maxDistance={1000}
        />
        <Environment preset="studio" />
        <group ref={groupRef}>
          <LampBase
            color={color}
          />
          <mesh
            position={[0, 0, 0]}
          >
            <CustomLampGeometry
              height={height}
              width={bottomWidth / 2} // Radius = Diameter / 2
              holeRadius={32} // 32mm radius = 64mm diameter cutout
              twist={twist}
              ridges={ridges}
              ridgeDepth={ridgeDepth}
              profileTop={profileTop}
              profileControl1={profileControl1}
              profileControl2={profileControl2}
            />
            <meshStandardMaterial
              color={color}
              opacity={alpha}
              transparent
              side={2}
            />
          </mesh>
        </group>
      </Canvas>
    </div>
  );
}
