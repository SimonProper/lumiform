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
    profileControl1: number;
    profileControl2: number;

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
    setProfileControl1: (val: number) => void;
    setProfileControl2: (val: number) => void;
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
    ridgeProfile: [0.54, 0.05, 0.6, 0.98], // Default organic curve
    profileControl1: 1.0,
    profileControl2: 0.8,

    color: "#ff69b4",
    alpha: 1,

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
    setProfileControl1: (profileControl1) => set({ profileControl1 }),
    setProfileControl2: (profileControl2) => set({ profileControl2 }),
    setColor: (color) => set({ color }),
    setAlpha: (alpha) => set({ alpha }),
    setUiMode: (uiMode) => set({ uiMode }),
    setDimensions: (dimensions) => set({ dimensions }),
    setSelectedPart: (selectedPart) => set({ selectedPart }),
}));
