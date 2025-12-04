import { useMemo } from 'react';
import * as THREE from 'three';

interface CustomLampGeometryProps {
    height?: number;
    width?: number;
    twist?: number;
    ridges?: number;
    ridgeDepth?: number;
    // Profile controls (Cubic Bezier)
    profileTop?: number;      // Width at top (relative to base width)
    profileControl1?: number; // Control point 1 (pulls lower 1/3)
    profileControl2?: number; // Control point 2 (pulls upper 2/3)
    holeRadius?: number;      // Radius of the cutout for the base
    ridgeProfile?: [number, number, number, number]; // Bezier control points [x1, y1, x2, y2]
}

// Helper class for Cubic Bezier solving (similar to bezier-easing)
class CubicBezier {
    cx: number;
    bx: number;
    ax: number;
    cy: number;
    by: number;
    ay: number;

    constructor(p1x: number, p1y: number, p2x: number, p2y: number) {
        // Calculate the polynomial coefficients, implicit first and last control points are (0,0) and (1,1).
        this.cx = 3.0 * p1x;
        this.bx = 3.0 * (p2x - p1x) - this.cx;
        this.ax = 1.0 - this.cx - this.bx;

        this.cy = 3.0 * p1y;
        this.by = 3.0 * (p2y - p1y) - this.cy;
        this.ay = 1.0 - this.cy - this.by;
    }

    sampleCurveX(t: number) {
        // `ax t^3 + bx t^2 + cx t' expanded using Horner's rule.
        return ((this.ax * t + this.bx) * t + this.cx) * t;
    }

    sampleCurveY(t: number) {
        return ((this.ay * t + this.by) * t + this.cy) * t;
    }

    sampleCurveDerivativeX(t: number) {
        return (3.0 * this.ax * t + 2.0 * this.bx) * t + this.cx;
    }

    solveCurveX(x: number, epsilon: number = 1e-6) {
        let t0;
        let t1;
        let t2;
        let x2;
        let d2;
        let i;

        // First try a few iterations of Newton's method -- normally very fast.
        for (t2 = x, i = 0; i < 8; i++) {
            x2 = this.sampleCurveX(t2) - x;
            if (Math.abs(x2) < epsilon) return t2;
            d2 = this.sampleCurveDerivativeX(t2);
            if (Math.abs(d2) < 1e-6) break;
            t2 = t2 - x2 / d2;
        }

        // No solution found - use bi-section
        t0 = 0.0;
        t1 = 1.0;
        t2 = x;

        if (t2 < t0) return t0;
        if (t2 > t1) return t1;

        while (t0 < t1) {
            x2 = this.sampleCurveX(t2);
            if (Math.abs(x2 - x) < epsilon) return t2;
            if (x2 > x) t1 = t2;
            else t0 = t2;
            t2 = (t1 - t0) * 0.5 + t0;
        }

        return t2;
    }

    solve(x: number) {
        return this.sampleCurveY(this.solveCurveX(x));
    }
}

export function CustomLampGeometry({
    height = 2,
    width = 1,
    twist = 0,
    ridges = 4,
    ridgeDepth = 0.1,
    profileTop = 0.5,
    profileControl1 = 1,
    profileControl2 = 1,
    holeRadius = 0,
    ridgeProfile = [0.5, 0, 0.5, 1], // Default linear-ish
}: CustomLampGeometryProps) {
    // Pre-calculate the bezier solver when the profile changes
    const ridgeBezier = useMemo(() => {
        const [x1, y1, x2, y2] = ridgeProfile;
        // Validate inputs to prevent NaNs
        if (isNaN(x1) || isNaN(y1) || isNaN(x2) || isNaN(y2)) {
            return new CubicBezier(0.5, 0, 0.5, 1); // Fallback
        }
        return new CubicBezier(x1, y1, x2, y2);
    }, [ridgeProfile]);

    const { vertices, indices, uvs, normals } = useMemo(() => {
        // Resolution parameters - reduced to prevent WebGL context loss
        const heightSegments = 100;
        const radialSegments = 100;

        const indicesArr = [];
        const verticesArr = [];
        const normalsArr = [];
        const uvsArr = [];

        // Helper function to calculate position at u,v
        const getPosition = (u: number, v: number) => {
            // Generate from y=0 upwards
            const currentHeight = v * height;

            // Profile Calculation (Cubic Bezier)
            // B(t) = (1-t)^3 * P0 + 3(1-t)^2 * t * P1 + 3(1-t) * t^2 * P2 + t^3 * P3
            // P0 is fixed at 1 (base width)
            const t = v;
            const oneMinusT = 1 - t;

            const P0 = 1;
            const P1 = profileControl1;
            const P2 = profileControl2;
            const P3 = profileTop;

            const radiusScale =
                Math.pow(oneMinusT, 3) * P0 +
                3 * Math.pow(oneMinusT, 2) * t * P1 +
                3 * oneMinusT * Math.pow(t, 2) * P2 +
                Math.pow(t, 3) * P3;

            let currentBaseRadius = width * radiusScale;
            if (currentBaseRadius < 0) currentBaseRadius = 0;

            const theta = u * Math.PI * 2;

            // Apply twist
            // We want an S-curve for the twist so the ridges start vertical, 
            // twist in the middle, and end vertical.
            // Cubic smoothstep: t * t * (3 - 2 * t)
            const twistT = v;
            const smoothTwist = twistT * twistT * (3 - 2 * twistT);
            const currentTwist = twist * smoothTwist;
            const twistedTheta = theta + currentTwist;

            // Apply ridges using the custom bezier profile
            const sineWave = Math.sin(theta * ridges);
            const normalizedWave = (sineWave + 1) / 2; // 0 to 1

            // Use the bezier solver to shape the wave
            const shapedWave = ridgeBezier.solve(normalizedWave);

            // NO FADE: Ridges go all the way to the bottom.
            // The bottom cap will adapt to this wavy shape.

            // Center the wave so it goes in and out (-0.5 to 0.5)
            const ridgeOffset = (shapedWave - 0.5) * ridgeDepth;
            const currentRadius = currentBaseRadius + ridgeOffset;

            const x = currentRadius * Math.cos(twistedTheta);
            const z = currentRadius * Math.sin(twistedTheta);
            const y = currentHeight;

            return new THREE.Vector3(x, y, z);
        };

        // 1. Generate Main Shell Vertices
        for (let y = 0; y <= heightSegments; y++) {
            const v = y / heightSegments;

            for (let x = 0; x <= radialSegments; x++) {
                const u = x / radialSegments;

                // Position
                const pos = getPosition(u, v);
                verticesArr.push(pos.x, pos.y, pos.z);
                uvsArr.push(u, v);

                // Calculate Normal using finite difference
                // We pick a tiny offset to find the tangent vectors
                const epsilon = 0.001;

                // Tangent along U (around)
                const posU = getPosition(u + epsilon, v);
                const tangentU = new THREE.Vector3().subVectors(posU, pos).normalize();

                // Tangent along V (up)
                const posV = getPosition(u, v + epsilon);
                const tangentV = new THREE.Vector3().subVectors(posV, pos).normalize();

                // Normal is cross product of tangents
                // Order matters for direction (outward vs inward)
                // Cross(V, U) usually gives outward for this coordinate system
                const normal = new THREE.Vector3().crossVectors(tangentV, tangentU).normalize();

                normalsArr.push(normal.x, normal.y, normal.z);
            }
        }

        // 2. Generate Main Shell Indices
        for (let y = 0; y < heightSegments; y++) {
            for (let x = 0; x < radialSegments; x++) {
                const a = y * (radialSegments + 1) + x;
                const b = (y + 1) * (radialSegments + 1) + x;
                const c = (y + 1) * (radialSegments + 1) + (x + 1);
                const d = y * (radialSegments + 1) + (x + 1);

                // faces
                indicesArr.push(a, b, d);
                indicesArr.push(b, c, d);
            }
        }

        // 3. Generate Bottom Cap (if holeRadius is provided)
        if (holeRadius > 0) {
            // We need two rings for the bottom cap to ensure flat shading:
            // 1. Outer ring (duplicates the shell bottom position but with DOWN normals)
            // 2. Inner ring (at holeRadius with DOWN normals)

            const capStartIndex = verticesArr.length / 3;

            // Generate both rings
            for (let ring = 0; ring < 2; ring++) {
                const isOuter = ring === 0;

                for (let x = 0; x <= radialSegments; x++) {
                    const u = x / radialSegments;

                    let xPos, zPos;

                    if (isOuter) {
                        // For outer ring, use EXACTLY the same position as the shell at v=0
                        // This guarantees they match perfectly.
                        const pos = getPosition(u, 0);
                        xPos = pos.x;
                        zPos = pos.z;
                    } else {
                        // Inner ring is a perfect circle
                        const theta = u * Math.PI * 2;
                        xPos = holeRadius * Math.cos(theta);
                        zPos = holeRadius * Math.sin(theta);
                    }

                    verticesArr.push(xPos, 0, zPos);
                    uvsArr.push(u, isOuter ? 1 : 0); // Simple UV mapping for cap
                    normalsArr.push(0, -1, 0); // Pointing down
                }
            }

            // Connect Outer Ring to Inner Ring
            const outerRingStart = capStartIndex;
            const innerRingStart = capStartIndex + (radialSegments + 1);

            for (let x = 0; x < radialSegments; x++) {
                const outerCurrent = outerRingStart + x;
                const outerNext = outerRingStart + x + 1;
                const innerCurrent = innerRingStart + x;
                const innerNext = innerRingStart + x + 1;

                // Create faces for the ring (facing down)
                // We want the normal to point down (0, -1, 0).
                // Standard CCW winding looking from the "front" (which is bottom here).
                // So if we look from bottom, vertices should be CCW.
                // If we look from top (standard), they should be CW.

                // Triangle 1: OuterCurrent -> OuterNext -> InnerNext
                indicesArr.push(outerCurrent, outerNext, innerNext);

                // Triangle 2: OuterCurrent -> InnerNext -> InnerCurrent
                indicesArr.push(outerCurrent, innerNext, innerCurrent);
            }
        }

        return {
            vertices: new Float32Array(verticesArr),
            indices: new Uint32Array(indicesArr),
            uvs: new Float32Array(uvsArr),
            normals: new Float32Array(normalsArr),
        };
    }, [height, width, twist, ridges, ridgeDepth, profileTop, profileControl1, profileControl2, holeRadius, ridgeBezier]);

    return (
        <bufferGeometry>
            <bufferAttribute
                attach="attributes-position"
                args={[vertices, 3]}
            />
            <bufferAttribute
                attach="attributes-normal"
                args={[normals, 3]}
            />
            <bufferAttribute
                attach="attributes-uv"
                args={[uvs, 2]}
            />
            <bufferAttribute
                attach="index"
                args={[indices, 1]}
            />
        </bufferGeometry>
    );
}
