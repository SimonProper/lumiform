import { useRef } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ConfiguratorUI } from "../components/ConfiguratorUI";
import { Scene } from "../components/Scene";

export const Route = createFileRoute("/")({
  component: App,
});

function App() {
  const exportRef = useRef<(() => void) | null>(null);

  const handleExport = () => {
    if (exportRef.current) {
      exportRef.current();
    }
  };

  return (
    <div className="flex h-screen w-screen bg-gray-100 overflow-hidden">
      {/* 3D Scene */}
      <div className="flex-1 relative">
        <Scene exportRef={exportRef} />

        {/* Overlay Instructions */}
        <div className="absolute top-4 left-4 pointer-events-none opacity-50">
          <p className="text-xs text-gray-400">
            Left Click to Rotate • Right Click to Pan • Scroll to Zoom
          </p>
        </div>
      </div>

      {/* Sidebar */}
      <ConfiguratorUI
        className="w-80 flex-shrink-0 shadow-xl z-10"
        onExport={handleExport}
      />
    </div>
  );
}
