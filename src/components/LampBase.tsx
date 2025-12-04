
import { useLoader } from '@react-three/fiber';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import * as THREE from 'three';
import { useMemo } from 'react';


import type { ComponentProps } from 'react';

interface LampBaseProps extends ComponentProps<'group'> {
    scale?: number;
    color?: string;
}

export function LampBase({ scale = 1, color = '#333', ...props }: LampBaseProps) {
    const obj = useLoader(OBJLoader, '/lamp-base.obj');

    // Declarative rendering:
    // ... (rest of the code)

    const meshes = useMemo(() => {
        // ... (mesh extraction logic)
        const meshList: THREE.Mesh[] = [];
        obj.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
                meshList.push(child as THREE.Mesh);
            }
        });
        return meshList;
    }, [obj]);

    return (
        <group scale={[scale, scale, scale]} {...props}>
            {meshes.map((mesh) => (
                <mesh
                    key={mesh.uuid}
                    geometry={mesh.geometry}
                    castShadow
                    receiveShadow
                    position={mesh.position}
                    rotation={mesh.rotation}
                    scale={mesh.scale}
                >
                    <meshStandardMaterial
                        color={color}
                        roughness={0.5}
                        metalness={0.5}
                    />
                </mesh>
            ))}
        </group>
    );
}
