import { createFileRoute } from "@tanstack/react-router";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Environment } from "@react-three/drei";

export const Route = createFileRoute("/")({
  component: App,
});

import { useRef } from "react";
import * as THREE from "three";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";
import { useControls } from "leva";


function App() {
  const groupRef = useRef<THREE.Group>(null);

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
      <Canvas className="h-full w-full" shadows camera={{ position: [0, height, height * 2.5], fov: 45 }}>
        <OrbitControls makeDefault target={[0, height / 2, 0]} minDistance={10} maxDistance={1000} />
        <Environment preset="studio" />
        <group ref={groupRef}>
          <mesh position={[0, 0, 0]}>
          </mesh>
        </group>
      </Canvas>
    </div>
  );
}
