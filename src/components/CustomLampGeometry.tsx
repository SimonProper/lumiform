import { useMemo } from 'react';
import * as THREE from 'three';

interface CustomLampGeometryProps {
    height?: number;
    width?: number;
    twist?: number;
    ridges?: number;
    ridgeDepth?: number;
    // Profile controls (Cubic Bezier)
    profileTop?: number;      // Ratio of top radius to bottom radius
    holeRadius?: number;      // Radius of the cutout for the base
    ridgeProfile?: [number, number, number, number]; // Bezier control points [x1, y1, x2, y2]
    lampProfile?: [number, number, number, number]; // Bezier control points [x1, y1, x2, y2]
    wallThickness?: number;
}

// Helper class for General Cubic Bezier solving
class GeneralCubicBezier {
    p0x: number; p0y: number;
    p1x: number; p1y: number;
    p2x: number; p2y: number;
    p3x: number; p3y: number;

    cx: number; bx: number; ax: number;
    cy: number; by: number; ay: number;

    constructor(p0x: number, p0y: number, p1x: number, p1y: number, p2x: number, p2y: number, p3x: number, p3y: number) {
        this.p0x = p0x; this.p0y = p0y;
        this.p1x = p1x; this.p1y = p1y;
        this.p2x = p2x; this.p2y = p2y;
        this.p3x = p3x; this.p3y = p3y;

        // Calculate polynomial coefficients
        this.cx = 3.0 * (p1x - p0x);
        this.bx = 3.0 * (p2x - p1x) - this.cx;
        this.ax = p3x - p0x - this.cx - this.bx;

        this.cy = 3.0 * (p1y - p0y);
        this.by = 3.0 * (p2y - p1y) - this.cy;
        this.ay = p3y - p0y - this.cy - this.by;
    }

    sampleCurveX(t: number) {
        return ((this.ax * t + this.bx) * t + this.cx) * t + this.p0x;
    }

    sampleCurveY(t: number) {
        return ((this.ay * t + this.by) * t + this.cy) * t + this.p0y;
    }

    sampleCurveDerivativeX(t: number) {
        return (3.0 * this.ax * t + 2.0 * this.bx) * t + this.cx;
    }

    solveCurveX(x: number, epsilon: number = 1e-6) {
        let t0, t1, t2, x2, d2, i;

        // First try Newton's method
        for (t2 = x, i = 0; i < 8; i++) {
            x2 = this.sampleCurveX(t2) - x;
            if (Math.abs(x2) < epsilon) return t2;
            d2 = this.sampleCurveDerivativeX(t2);
            if (Math.abs(d2) < 1e-6) break;
            t2 = t2 - x2 / d2;
        }

        // Fallback to bi-section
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

// Helper class for Cubic Bezier solving (similar to bezier-easing)
// This class is specifically for curves from (0,0) to (1,1) with two control points.
class CubicBezier {
    cx: number; bx: number; ax: number;
    cy: number; by: number; ay: number;
    constructor(p1x: number, p1y: number, p2x: number, p2y: number) {
        this.cx = 3.0 * p1x;
        this.bx = 3.0 * (p2x - p1x) - this.cx;
        this.ax = 1.0 - this.cx - this.bx;
        this.cy = 3.0 * p1y;
        this.by = 3.0 * (p2y - p1y) - this.cy;
        this.ay = 1.0 - this.cy - this.by;
    }
    sampleCurveX(t: number) { return ((this.ax * t + this.bx) * t + this.cx) * t; }
    sampleCurveY(t: number) { return ((this.ay * t + this.by) * t + this.cy) * t; }
    sampleCurveDerivativeX(t: number) { return (3.0 * this.ax * t + 2.0 * this.bx) * t + this.cx; }
    solveCurveX(x: number, epsilon: number = 1e-6) {
        let t0, t1, t2, x2, d2, i;

        // First try Newton's method
        for (t2 = x, i = 0; i < 8; i++) {
            x2 = this.sampleCurveX(t2) - x;
            if (Math.abs(x2) < epsilon) return t2;
            d2 = this.sampleCurveDerivativeX(t2);
            if (Math.abs(d2) < 1e-6) break;
            t2 = t2 - x2 / d2;
        }
        // Fallback to bi-section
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
    solve(x: number) { return this.sampleCurveY(this.solveCurveX(x)); }
}


export function CustomLampGeometry({
    height = 2,
    width = 1,
    twist = 0,
    ridges = 4,
    ridgeDepth = 0.1,
    profileTop = 0.5,
    holeRadius = 0,
    ridgeProfile = [0.5, 0, 0.5, 1],
    lampProfile = [0.4, 1, 0.6, 1],
    wallThickness = 4,
}: CustomLampGeometryProps) {
    // Ridge Bezier (Normalized 0-1)
    const ridgeBezier = useMemo(() => {
        const [x1, y1, x2, y2] = ridgeProfile;
        if (isNaN(x1) || isNaN(y1) || isNaN(x2) || isNaN(y2)) return new CubicBezier(0.5, 0, 0.5, 1);
        return new CubicBezier(x1, y1, x2, y2);
    }, [ridgeProfile]);

    // Lamp Profile Bezier (General)
    const lampBezier = useMemo(() => {
        const [x1, y1, x2, y2] = lampProfile;
        // P0 = (0, 1) -> Height 0, Radius Scale 1 (base width)
        // P3 = (1, profileTop) -> Height 1, Radius Scale profileTop (top width relative to base)
        // P1 = (x1, y1)
        // P2 = (x2, y2)
        // Note: x values for lampProfile are normalized height (0 to 1), y values are radius scale (relative to base width)
        return new GeneralCubicBezier(0, 1, x1, y1, x2, y2, 1, profileTop);
    }, [lampProfile, profileTop]);

    const { vertices, indices, uvs, normals } = useMemo(() => {
        // Resolution parameters
        const heightSegments = 200;
        const radialSegments = 200;

        const indicesArr = [];
        const verticesArr = [];
        const normalsArr = [];
        const uvsArr = [];

        // Helper function to calculate position at u,v
        const getPosition = (u: number, v: number, offset: number = 0) => {
            // Generate from y=0 upwards
            const currentHeight = v * height;

            // Profile Calculation (Using General Bezier)
            // v is normalized height (0 to 1)
            // lampBezier.solve(v) gives the Radius Scale at height v
            let radiusScale = lampBezier.sampleCurveY(lampBezier.solveCurveX(v)); // Solve for t given x=v, then sample Y at that t

            let currentBaseRadius = width * radiusScale;
            if (currentBaseRadius < 0) currentBaseRadius = 0;

            const theta = u * Math.PI * 2;

            // Apply twist
            const twistT = v;
            const smoothTwist = twistT * twistT * (3 - 2 * twistT);
            const currentTwist = twist * smoothTwist;
            const twistedTheta = theta + currentTwist;

            // Apply ridges
            const sineWave = Math.sin(theta * ridges);
            const normalizedWave = (sineWave + 1) / 2;
            const shapedWave = ridgeBezier.solve(normalizedWave);

            const ridgeOffset = (shapedWave - 0.5) * ridgeDepth;

            // Apply wall thickness offset
            // We apply it along the radius for simplicity, though technically should be along normal
            let currentRadius = currentBaseRadius + ridgeOffset + offset;
            if (currentRadius < 0.1) currentRadius = 0.1; // Prevent inversion

            const x = currentRadius * Math.cos(twistedTheta);
            const z = currentRadius * Math.sin(twistedTheta);
            const y = currentHeight;

            return new THREE.Vector3(x, y, z);
        };

        let currentVertexIndex = 0;

        // --- 1. OUTER SHELL ---
        const outerStart = currentVertexIndex;
        for (let y = 0; y <= heightSegments; y++) {
            const v = y / heightSegments;
            for (let x = 0; x <= radialSegments; x++) {
                const u = x / radialSegments;
                const pos = getPosition(u, v, 0);
                verticesArr.push(pos.x, pos.y, pos.z);
                uvsArr.push(u, v);

                // Normal
                const epsilon = 0.001;
                const posU = getPosition(u + epsilon, v, 0);
                const tangentU = new THREE.Vector3().subVectors(posU, pos).normalize();
                const posV = getPosition(u, v + epsilon, 0);
                const tangentV = new THREE.Vector3().subVectors(posV, pos).normalize();
                const normal = new THREE.Vector3().crossVectors(tangentV, tangentU).normalize();
                normalsArr.push(normal.x, normal.y, normal.z);
                currentVertexIndex++;
            }
        }

        // Indices Outer
        for (let y = 0; y < heightSegments; y++) {
            for (let x = 0; x < radialSegments; x++) {
                const a = outerStart + y * (radialSegments + 1) + x;
                const b = outerStart + (y + 1) * (radialSegments + 1) + x;
                const c = outerStart + (y + 1) * (radialSegments + 1) + (x + 1);
                const d = outerStart + y * (radialSegments + 1) + (x + 1);
                indicesArr.push(a, b, d);
                indicesArr.push(b, c, d);
            }
        }

        // --- 2. INNER SHELL ---
        const innerStart = currentVertexIndex;
        for (let y = 0; y <= heightSegments; y++) {
            const v = y / heightSegments;
            for (let x = 0; x <= radialSegments; x++) {
                const u = x / radialSegments;
                const pos = getPosition(u, v, -wallThickness);
                verticesArr.push(pos.x, pos.y, pos.z);
                uvsArr.push(u, v);

                // Normal (Inverted)
                const epsilon = 0.001;
                const posU = getPosition(u + epsilon, v, -wallThickness);
                const tangentU = new THREE.Vector3().subVectors(posU, pos).normalize();
                const posV = getPosition(u, v + epsilon, -wallThickness);
                const tangentV = new THREE.Vector3().subVectors(posV, pos).normalize();
                const normal = new THREE.Vector3().crossVectors(tangentV, tangentU).normalize().negate();
                normalsArr.push(normal.x, normal.y, normal.z);
                currentVertexIndex++;
            }
        }

        // Indices Inner (Reversed)
        for (let y = 0; y < heightSegments; y++) {
            for (let x = 0; x < radialSegments; x++) {
                const a = innerStart + y * (radialSegments + 1) + x;
                const b = innerStart + (y + 1) * (radialSegments + 1) + x;
                const c = innerStart + (y + 1) * (radialSegments + 1) + (x + 1);
                const d = innerStart + y * (radialSegments + 1) + (x + 1);
                indicesArr.push(a, d, b);
                indicesArr.push(b, d, c);
            }
        }

        // --- 3. TOP RIM ---
        // Duplicate vertices for sharp edge
        const topRimStart = currentVertexIndex;

        // Outer Top Ring (Normal UP)
        for (let x = 0; x <= radialSegments; x++) {
            const u = x / radialSegments;
            const pos = getPosition(u, 1, 0); // v=1 (top), offset=0 (outer)
            verticesArr.push(pos.x, pos.y, pos.z);
            uvsArr.push(u, 1);
            normalsArr.push(0, 1, 0);
            currentVertexIndex++;
        }

        // Inner Top Ring (Normal UP)
        for (let x = 0; x <= radialSegments; x++) {
            const u = x / radialSegments;
            const pos = getPosition(u, 1, -wallThickness); // v=1 (top), offset=-thick (inner)
            verticesArr.push(pos.x, pos.y, pos.z);
            uvsArr.push(u, 0); // Map to 0 for inner edge
            normalsArr.push(0, 1, 0);
            currentVertexIndex++;
        }

        // Indices Top Rim (FLIPPED WINDING)
        const outerTopRingStart = topRimStart;
        const innerTopRingStart = topRimStart + (radialSegments + 1);
        for (let x = 0; x < radialSegments; x++) {
            const outCurr = outerTopRingStart + x;
            const outNext = outerTopRingStart + x + 1;
            const inCurr = innerTopRingStart + x;
            const inNext = innerTopRingStart + x + 1;

            // Outer -> Inner (Facing UP)
            indicesArr.push(outCurr, inCurr, inNext);
            indicesArr.push(outCurr, inNext, outNext);
        }

        // --- 4. BOTTOM RIM ---
        const bottomRimStart = currentVertexIndex;

        // Outer Bottom Ring (Normal DOWN)
        for (let x = 0; x <= radialSegments; x++) {
            const u = x / radialSegments;
            const pos = getPosition(u, 0, 0); // v=0 (bottom), offset=0 (outer)
            verticesArr.push(pos.x, pos.y, pos.z);
            uvsArr.push(u, 0);
            normalsArr.push(0, -1, 0);
            currentVertexIndex++;
        }

        // Inner Bottom Ring (Normal DOWN)
        for (let x = 0; x <= radialSegments; x++) {
            const u = x / radialSegments;
            const pos = getPosition(u, 0, -wallThickness); // v=0 (bottom), offset=-thick (inner)
            verticesArr.push(pos.x, pos.y, pos.z);
            uvsArr.push(u, 1);
            normalsArr.push(0, -1, 0);
            currentVertexIndex++;
        }

        // Indices Bottom Rim (FLIPPED WINDING)
        const outerBotRingStart = bottomRimStart;
        const innerBotRingStart = bottomRimStart + (radialSegments + 1);
        for (let x = 0; x < radialSegments; x++) {
            const outCurr = outerBotRingStart + x;
            const outNext = outerBotRingStart + x + 1;
            const inCurr = innerBotRingStart + x;
            const inNext = innerBotRingStart + x + 1;

            // Outer -> Inner (Facing DOWN)
            indicesArr.push(outCurr, inNext, inCurr);
            indicesArr.push(outCurr, outNext, inNext);
        }

        // --- 5. BOTTOM CAP (Connecting Inner Bottom to Hole) ---
        if (holeRadius > 0) {
            const capStart = currentVertexIndex;

            // 1. Inner Bottom Ring (Duplicate of Inner Shell Bottom, Normal DOWN)
            // We reuse the position logic from the inner shell bottom
            for (let x = 0; x <= radialSegments; x++) {
                const u = x / radialSegments;
                const pos = getPosition(u, 0, -wallThickness);
                verticesArr.push(pos.x, pos.y, pos.z);
                uvsArr.push(u, 1);
                normalsArr.push(0, -1, 0);
                currentVertexIndex++;
            }

            // 2. Hole Ring (At holeRadius, Normal DOWN)
            for (let x = 0; x <= radialSegments; x++) {
                const u = x / radialSegments;
                const theta = u * Math.PI * 2;
                const xPos = holeRadius * Math.cos(theta);
                const zPos = holeRadius * Math.sin(theta);

                verticesArr.push(xPos, 0, zPos);
                uvsArr.push(u, 0);
                normalsArr.push(0, -1, 0);
                currentVertexIndex++;
            }

            // 3. Inner Bottom Ring (Duplicate for TOP face, Normal UP)
            for (let x = 0; x <= radialSegments; x++) {
                const u = x / radialSegments;
                const pos = getPosition(u, 0, -wallThickness);
                verticesArr.push(pos.x, pos.y, pos.z);
                uvsArr.push(u, 1);
                normalsArr.push(0, 1, 0); // UP
                currentVertexIndex++;
            }

            // 4. Hole Ring (Duplicate for TOP face, Normal UP)
            for (let x = 0; x <= radialSegments; x++) {
                const u = x / radialSegments;
                const theta = u * Math.PI * 2;
                const xPos = holeRadius * Math.cos(theta);
                const zPos = holeRadius * Math.sin(theta);

                verticesArr.push(xPos, 0, zPos);
                uvsArr.push(u, 0);
                normalsArr.push(0, 1, 0); // UP
                currentVertexIndex++;
            }

            // Indices for Bottom Cap (Facing DOWN)
            const capOuterStart = capStart;
            const capInnerStart = capStart + (radialSegments + 1);

            for (let x = 0; x < radialSegments; x++) {
                const outCurr = capOuterStart + x;
                const outNext = capOuterStart + x + 1;
                const inCurr = capInnerStart + x;
                const inNext = capInnerStart + x + 1;

                // Outer -> Inner (Facing DOWN)
                // Same winding as Bottom Rim
                indicesArr.push(outCurr, inNext, inCurr);
                indicesArr.push(outCurr, outNext, inNext);
            }

            // Indices for Top Cap (Facing UP)
            const topCapOuterStart = capStart + 2 * (radialSegments + 1);
            const topCapInnerStart = capStart + 3 * (radialSegments + 1);

            for (let x = 0; x < radialSegments; x++) {
                const outCurr = topCapOuterStart + x;
                const outNext = topCapOuterStart + x + 1;
                const inCurr = topCapInnerStart + x;
                const inNext = topCapInnerStart + x + 1;

                // Reverse winding for UP facing
                indicesArr.push(outCurr, inCurr, inNext);
                indicesArr.push(outCurr, inNext, outNext);
            }
        }

        return {
            vertices: new Float32Array(verticesArr),
            indices: new Uint32Array(indicesArr),
            uvs: new Float32Array(uvsArr),
            normals: new Float32Array(normalsArr),
        };
    }, [height, width, twist, ridges, ridgeDepth, profileTop, holeRadius, ridgeBezier, lampBezier, wallThickness]);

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
