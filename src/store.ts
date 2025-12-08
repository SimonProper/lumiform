import { create } from 'zustand';

export type RidgeProfileType = [number, number, number, number];

export interface LampState {
    // Dimensions (mm)
    height: number;
    bottomWidth: number; // Diameter of the bottom
    topWidth: number;    // Diameter of the top

    // Style
    twist: number;
    ridges: number;
    ridgeDepth: number;
    ridgeProfile: RidgeProfileType;
    lampProfile: RidgeProfileType; // Reusing the tuple type [x1, y1, x2, y2]
    wallThickness: number;

    // Material
    color: string;
    alpha: number;

    // UI State
    uiMode: 'simple' | 'advanced';
    dimensions: { x: number; y: number; z: number };
    selectedPart: string | null;

    // Actions
    setHeight: (height: number) => void;
    setBottomWidth: (width: number) => void;
    setTopWidth: (width: number) => void;
    setTwist: (twist: number) => void;
    setRidges: (ridges: number) => void;
    setRidgeDepth: (depth: number) => void;
    setRidgeProfile: (profile: RidgeProfileType) => void;
    setLampProfile: (profile: RidgeProfileType) => void;
    setWallThickness: (thickness: number) => void;
    setColor: (color: string) => void;
    setAlpha: (alpha: number) => void;
    setUiMode: (mode: 'simple' | 'advanced') => void;
    setDimensions: (dim: { x: number; y: number; z: number }) => void;
    setSelectedPart: (part: string | null) => void;
}

export const useLampStore = create<LampState>((set) => ({
    // Default Values
    height: 100,
    bottomWidth: 100,
    topWidth: 50, // Default top diameter

    twist: Math.PI * 2,
    ridges: 8,
    ridgeDepth: 5,
    ridgeProfile: [0.54, 0.05, 0.6, 0.98], // Default  ridgeProfile: [0.5, 0, 0.5, 1],
    lampProfile: [0.4, 1, 0.6, 1], // [x1, y1, x2, y2] // Added
    wallThickness: 4,
    profileControl1: 1,
    profileControl2: 0.8,

    color: "#ffffff",
    alpha: 0.1,

    uiMode: 'simple',
    dimensions: { x: 0, y: 0, z: 0 },
    selectedPart: null,

    // Setters
    setHeight: (height) => set({ height }),
    setBottomWidth: (bottomWidth) => set({ bottomWidth }),
    setTopWidth: (topWidth) => set({ topWidth }),
    setTwist: (twist) => set({ twist }),
    setRidges: (ridges) => set({ ridges }),
    setRidgeDepth: (ridgeDepth) => set({ ridgeDepth }),
    setRidgeProfile: (ridgeProfile) => set({ ridgeProfile }),
    setLampProfile: (lampProfile) => set({ lampProfile }), // Added
    setWallThickness: (wallThickness) => set({ wallThickness }),
    setColor: (color) => set({ color }),
    setAlpha: (alpha) => set({ alpha }),
    setUiMode: (uiMode) => set({ uiMode }),
    setDimensions: (dimensions) => set({ dimensions }),
    setSelectedPart: (selectedPart) => set({ selectedPart }),
}));
