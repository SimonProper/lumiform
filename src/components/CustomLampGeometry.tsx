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
}: CustomLampGeometryProps) {
    const { vertices, indices, uvs, normals } = useMemo(() => {
        // Resolution parameters
        const heightSegments = 300;
        const radialSegments = 300;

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

            // Apply ridges (Meringue style: fat ridges, sharp valleys)
            // We map sin(-1..1) to (0..1) and apply a power to shape it
            const sineWave = Math.sin(theta * ridges);
            const normalizedWave = (sineWave + 1) / 2; // 0 to 1
            // Power < 1 makes it rounder/fatter, Power > 1 makes it spikier/flatter valleys
            // 1.5 gives a smooth, organic profile with flatter valleys
            const shapedWave = Math.pow(normalizedWave, 1.5);

            // Fade out ridges at the bottom to match the base ring
            // We use a smoothstep-like transition over the first 10% of height
            const ridgeFade = Math.min(1, v * 10);

            // Center the wave so it goes in and out (-0.5 to 0.5)
            const ridgeOffset = (shapedWave - 0.5) * ridgeDepth * ridgeFade;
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
            // We need a ring of vertices at y=0 with radius = holeRadius
            // These will be appended to the end of the vertices array
            const innerRingStartIndex = verticesArr.length / 3;

            for (let x = 0; x <= radialSegments; x++) {
                const u = x / radialSegments;
                const theta = u * Math.PI * 2;

                // Inner ring position (y=0)
                const xPos = holeRadius * Math.cos(theta);
                const zPos = holeRadius * Math.sin(theta);

                verticesArr.push(xPos, 0, zPos);
                uvsArr.push(u, 0); // UVs for bottom cap
                normalsArr.push(0, -1, 0); // Pointing down
            }

            // Connect outer shell bottom (row 0) to inner ring
            // Outer row 0 indices are 0 to radialSegments
            for (let x = 0; x < radialSegments; x++) {
                const outerCurrent = x;
                const outerNext = x + 1;
                const innerCurrent = innerRingStartIndex + x;
                const innerNext = innerRingStartIndex + x + 1;

                // Create faces for the ring (facing down)
                // Order: Outer -> Inner -> InnerNext (to face down)
                // Wait, standard CCW:
                // Triangle 1: OuterCurrent, InnerNext, InnerCurrent
                // Triangle 2: OuterCurrent, OuterNext, InnerNext

                indicesArr.push(outerCurrent, innerNext, innerCurrent);
                indicesArr.push(outerCurrent, outerNext, innerNext);
            }
        }

        return {
            vertices: new Float32Array(verticesArr),
            indices: new Uint32Array(indicesArr),
            uvs: new Float32Array(uvsArr),
            normals: new Float32Array(normalsArr),
        };
    }, [height, width, twist, ridges, ridgeDepth, profileTop, profileControl1, profileControl2, holeRadius]);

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
