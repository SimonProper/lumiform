import React, { useRef, useState } from "react";
import { useLampStore, type RidgeProfileType } from "../store";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { Download, Box } from "lucide-react";

// --- Components ---

const LabelledSlider = ({
  label,
  value,
  min,
  max,
  step,
  onChange,
  unit = "",
}: any) => {
  const safeValue = typeof value === "number" && !isNaN(value) ? value : min;

  return (
    <div className="grid gap-3 mb-6">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-medium">{label}</Label>
        <span className="text-sm text-muted-foreground tabular-nums">
          {Math.round(safeValue * 100) / 100}
          {unit}
        </span>
      </div>
      <Slider
        value={[safeValue]}
        min={min}
        max={max}
        step={step}
        onValueChange={(v) => {
          const newValue = Array.isArray(v) ? v[0] : v;
          onChange(newValue);
        }}
      />
    </div>
  );
};

const BezierEditor = ({
  value,
  onChange,
}: {
  value: RidgeProfileType;
  onChange: (v: RidgeProfileType) => void;
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [dragging, setDragging] = useState<number | null>(null);

  const [x1, y1, x2, y2] = value;

  const handlePointerDown = (index: number) => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    setDragging(index);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragging === null || !svgRef.current) return;

    const rect = svgRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(
      0,
      Math.min(1, 1 - (e.clientY - rect.top) / rect.height),
    );

    const newValue = [...value] as RidgeProfileType;
    if (dragging === 1) {
      newValue[0] = parseFloat(x.toFixed(2));
      newValue[1] = parseFloat(y.toFixed(2));
    } else {
      newValue[2] = parseFloat(x.toFixed(2));
      newValue[3] = parseFloat(y.toFixed(2));
    }
    onChange(newValue);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    setDragging(null);
    (e.target as Element).releasePointerCapture(e.pointerId);
  };

  const s = 100; // size
  const cp1x = x1 * s;
  const cp1y = (1 - y1) * s;
  const cp2x = x2 * s;
  const cp2y = (1 - y2) * s;

  const pathD = `M 0 ${s} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${s} 0`;

  return (
    <div className="w-full aspect-square bg-muted/30 border rounded-lg p-1 overflow-hidden relative select-none touch-none mb-4">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${s} ${s}`}
        className="w-full h-full overflow-visible"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        <line
          x1="0"
          y1={s}
          x2={s}
          y2={0}
          stroke="currentColor"
          className="text-muted-foreground/20"
        />
        <line
          x1="0"
          y1={s}
          x2={cp1x}
          y2={cp1y}
          stroke="currentColor"
          className="text-muted-foreground/40"
          strokeDasharray="2 2"
        />
        <line
          x1={s}
          y1={0}
          x2={cp2x}
          y2={cp2y}
          stroke="currentColor"
          className="text-muted-foreground/40"
          strokeDasharray="2 2"
        />

        <path
          d={pathD}
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          className="text-primary"
        />

        <circle
          cx={cp1x}
          cy={cp1y}
          r="2"
          className="fill-primary cursor-pointer hover:scale-125 transition-transform origin-center"
          style={{ transformOrigin: `${cp1x}px ${cp1y}px` }}
          onPointerDown={handlePointerDown(1)}
        />
        <circle
          cx={cp2x}
          cy={cp2y}
          r="2"
          className="fill-primary cursor-pointer hover:scale-125 transition-transform origin-center"
          style={{ transformOrigin: `${cp2x}px ${cp2y}px` }}
          onPointerDown={handlePointerDown(2)}
        />
      </svg>
      <div className="absolute bottom-2 right-2 text-xs text-muted-foreground pointer-events-none font-medium">
        Profile Curve
      </div>
    </div>
  );
};

const LampProfileEditor = ({
  value,
  onChange,
  topRatio = 1,
}: {
  value: RidgeProfileType;
  onChange: (v: RidgeProfileType) => void;
  topRatio?: number;
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [dragging, setDragging] = useState<number | null>(null);

  const [x1, y1, x2, y2] = value;
  const maxScale = 3; // Max radius scale to visualize (Horizontal axis)

  const handlePointerDown = (index: number) => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    setDragging(index);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragging === null || !svgRef.current) return;

    const rect = svgRef.current.getBoundingClientRect();

    // SVG Coordinates (0-1)
    const svgX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const svgY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    // Map SVG to Bezier Values
    // SVG X (0-1) -> Radius (Bezier Y) (0-maxScale)
    const radius = svgX * maxScale;

    // SVG Y (1-0) -> Height (Bezier X) (0-1)
    // SVG Y=1 (Bottom) is Height=0
    // SVG Y=0 (Top) is Height=1
    const height = 1 - svgY;

    const newValue = [...value] as RidgeProfileType;
    if (dragging === 1) {
      newValue[0] = parseFloat(height.toFixed(2)); // x1 (Height)
      newValue[1] = parseFloat(radius.toFixed(2)); // y1 (Radius)
    } else {
      newValue[2] = parseFloat(height.toFixed(2)); // x2 (Height)
      newValue[3] = parseFloat(radius.toFixed(2)); // y2 (Radius)
    }
    onChange(newValue);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    setDragging(null);
    (e.target as Element).releasePointerCapture(e.pointerId);
  };

  const s = 100;

  // Mapping Functions
  // Height (Bezier X) -> SVG Y (Bottom to Top)
  const mapHeight = (h: number) => s - (h * s);

  // Radius (Bezier Y) -> SVG X (Left to Right)
  const mapRadius = (r: number) => (r / maxScale) * s;

  // Start Point (Base): Height=0, Radius=1
  const startX = mapRadius(1);
  const startY = mapHeight(0); // Bottom

  // End Point (Top): Height=1, Radius=topRatio
  const endX = mapRadius(topRatio);
  const endY = mapHeight(1); // Top

  // Control Points
  const cp1x = mapRadius(y1);
  const cp1y = mapHeight(x1);

  const cp2x = mapRadius(y2);
  const cp2y = mapHeight(x2);

  const pathD = `M ${startX} ${startY} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${endX} ${endY}`;

  return (
    <div className="w-full aspect-square bg-muted/30 border rounded-lg p-1 overflow-hidden relative select-none touch-none mb-4">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${s} ${s}`}
        className="w-full h-full overflow-visible"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        {/* Grid lines for Radius */}
        <line x1={mapRadius(1)} y1="0" x2={mapRadius(1)} y2={s} stroke="currentColor" strokeOpacity={0.1} strokeDasharray="4 4" />
        <line x1={mapRadius(2)} y1="0" x2={mapRadius(2)} y2={s} stroke="currentColor" strokeOpacity={0.1} strokeDasharray="4 4" />

        {/* Connection lines */}
        <line
          x1={startX}
          y1={startY}
          x2={cp1x}
          y2={cp1y}
          stroke="currentColor"
          className="text-muted-foreground/40"
          strokeDasharray="2 2"
        />
        <line
          x1={endX}
          y1={endY}
          x2={cp2x}
          y2={cp2y}
          stroke="currentColor"
          className="text-muted-foreground/40"
          strokeDasharray="2 2"
        />

        {/* Curve */}
        <path
          d={pathD}
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          className="text-primary"
        />

        {/* Start/End Points */}
        <circle cx={startX} cy={startY} r="2" className="fill-muted-foreground" />
        <circle cx={endX} cy={endY} r="2" className="fill-muted-foreground" />

        {/* Control Points */}
        <circle
          cx={cp1x}
          cy={cp1y}
          r="2"
          className="fill-primary cursor-pointer hover:scale-125 transition-transform origin-center"
          style={{ transformOrigin: `${cp1x}px ${cp1y}px` }}
          onPointerDown={handlePointerDown(1)}
        />
        <circle
          cx={cp2x}
          cy={cp2y}
          r="2"
          className="fill-primary cursor-pointer hover:scale-125 transition-transform origin-center"
          style={{ transformOrigin: `${cp2x}px ${cp2y}px` }}
          onPointerDown={handlePointerDown(2)}
        />
      </svg>
      <div className="absolute bottom-2 right-2 text-xs text-muted-foreground pointer-events-none">
        Vertical Profile
      </div>
    </div>
  );
};

// --- Main UI ---

const PRESETS = [
  { name: "Organic", profile: [0.5, 0, 0.5, 1] as RidgeProfileType },
  { name: "Sharp", profile: [0, 1, 1, 0] as RidgeProfileType },
  { name: "Round", profile: [0.5, 0, 0.5, 0.5] as RidgeProfileType },
  { name: "Square", profile: [0, 1, 0, 1] as RidgeProfileType },
];

const COLORS = [
  "#ff69b4", // Hot Pink
  "#3b82f6", // Blue
  "#10b981", // Emerald
  "#f59e0b", // Amber
  "#ef4444", // Red
  "#8b5cf6", // Violet
  "#ffffff", // White
  "#1f2937", // Gray
];

export function ConfiguratorUI({
  className,
  onExport,
}: {
  className?: string;
  onExport: () => void;
}) {
  // Use selective subscriptions to prevent excessive re-renders
  const uiMode = useLampStore((state) => state.uiMode);
  const setUiMode = useLampStore((state) => state.setUiMode);

  const height = useLampStore((state) => state.height);
  const setHeight = useLampStore((state) => state.setHeight);

  const bottomWidth = useLampStore((state) => state.bottomWidth);
  const setBottomWidth = useLampStore((state) => state.setBottomWidth);

  const topWidth = useLampStore((state) => state.topWidth);
  const setTopWidth = useLampStore((state) => state.setTopWidth);

  const twist = useLampStore((state) => state.twist);
  const setTwist = useLampStore((state) => state.setTwist);

  const ridges = useLampStore((state) => state.ridges);
  const setRidges = useLampStore((state) => state.setRidges);

  const ridgeDepth = useLampStore((state) => state.ridgeDepth);
  const setRidgeDepth = useLampStore((state) => state.setRidgeDepth);

  const ridgeProfile = useLampStore((state) => state.ridgeProfile);
  const setRidgeProfile = useLampStore((state) => state.setRidgeProfile);

  const lampProfile = useLampStore((state) => state.lampProfile);
  const setLampProfile = useLampStore((state) => state.setLampProfile);

  const wallThickness = useLampStore((state) => state.wallThickness);
  const setWallThickness = useLampStore((state) => state.setWallThickness);

  const color = useLampStore((state) => state.color);
  const setColor = useLampStore((state) => state.setColor);

  const alpha = useLampStore((state) => state.alpha);
  const setAlpha = useLampStore((state) => state.setAlpha);

  const dimensions = useLampStore((state) => state.dimensions);
  const selectedPart = useLampStore((state) => state.selectedPart);

  return (
    <div
      className={cn("bg-background border-r flex flex-col h-full", className)}
    >
      {/* Header */}
      <div className="p-6 border-b">
        <h1 className="text-2xl font-bold tracking-tight">Lumiform</h1>
        <p className="text-sm text-muted-foreground">Lamp Configurator</p>
      </div>

      {/* Mode Toggle */}
      <div className="p-4 pb-0">
        <Tabs
          value={uiMode}
          onValueChange={(v) => setUiMode(v as "simple" | "advanced")}
          className="w-full"
        >
          <TabsList className="w-full grid grid-cols-2">
            <TabsTrigger value="simple">Simple</TabsTrigger>
            <TabsTrigger value="advanced">Advanced</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-6 space-y-8">
        {/* Dimensions Section */}
        <section>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">
            Dimensions
          </h2>
          <LabelledSlider
            label="Total Height"
            value={height}
            min={50}
            max={400}
            step={1}
            unit="mm"
            onChange={setHeight}
          />
          <LabelledSlider
            label="Bottom Width"
            value={bottomWidth}
            min={100}
            max={200}
            step={1}
            unit="mm"
            onChange={setBottomWidth}
          />
          <LabelledSlider
            label="Top Width"
            value={topWidth}
            min={20}
            max={150}
            step={1}
            unit="mm"
            onChange={setTopWidth}
          />
          <LabelledSlider
            label="Wall Thickness"
            value={wallThickness}
            min={1}
            max={10}
            step={0.5}
            unit="mm"
            onChange={setWallThickness}
          />
        </section>

        <Separator />

        {/* Style Section */}
        <section>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">
            Style
          </h2>

          {/* Presets (Simple Mode) */}
          {uiMode === "simple" && (
            <div className="grid grid-cols-2 gap-3 mb-4">
              {PRESETS.map((preset) => (
                <Button
                  key={preset.name}
                  variant="outline"
                  onClick={() => setRidgeProfile(preset.profile)}
                  className="w-full"
                >
                  {preset.name}
                </Button>
              ))}
            </div>
          )}

          {/* Advanced Controls */}
          {uiMode === "advanced" && (
            <div className="space-y-6">
              <LabelledSlider
                label="Twist"
                value={twist}
                min={0}
                max={Math.PI * 6}
                step={0.1}
                onChange={setTwist}
              />
              <LabelledSlider
                label="Ridges"
                value={ridges}
                min={2}
                max={30}
                step={1}
                onChange={setRidges}
              />
              <LabelledSlider
                label="Ridge Depth"
                value={ridgeDepth}
                min={0}
                max={20}
                step={0.5}
                unit="mm"
                onChange={setRidgeDepth}
              />

              <div className="space-y-3">
                <Label>Ridge Profile</Label>
                <BezierEditor value={ridgeProfile} onChange={setRidgeProfile} />
              </div>

              <div className="space-y-4">
                <Label>Vertical Profile</Label>
                <LampProfileEditor
                  value={lampProfile}
                  onChange={setLampProfile}
                  topRatio={
                    bottomWidth > 0 ? topWidth / bottomWidth : 1
                  }
                />
              </div>
            </div>
          )}
        </section>

        <Separator />

        {/* Material Section */}
        <section>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">
            Material
          </h2>
          <div className="flex flex-wrap gap-3 mb-6">
            {COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                className={cn(
                  "w-8 h-8 rounded-full border-2 transition-all hover:scale-110 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
                  color === c
                    ? "border-primary scale-110"
                    : "border-transparent",
                )}
                style={{ backgroundColor: c }}
              />
            ))}
            <div className="relative w-8 h-8 rounded-full overflow-hidden border-2 border-muted hover:border-primary transition-colors">
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[150%] h-[150%] p-0 border-0 cursor-pointer"
              />
            </div>
          </div>
          <LabelledSlider
            label="Transparency"
            value={1 - alpha}
            min={0}
            max={1}
            step={0.01}
            onChange={(v: number) => setAlpha(1 - v)}
          />
        </section>
      </div>

      {/* Footer / Export */}
      <div className="p-6 border-t bg-muted/10">
        <div className="flex justify-between items-center mb-4 text-xs font-medium text-muted-foreground">
          <div className="flex items-center gap-2">
            <Box className="w-4 h-4" />
            <span>
              {dimensions.x} x {dimensions.y} x {dimensions.z} mm
            </span>
          </div>
          {selectedPart && (
            <span className="text-primary font-bold">{selectedPart}</span>
          )}
        </div>
        <Button onClick={onExport} className="w-full" size="lg">
          <Download className="w-4 h-4 mr-2" />
          Export STL
        </Button>
      </div>
    </div>
  );
}
