import React, { Component, Suspense, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import type { Object3D } from 'three';

interface GLBFallbackBoundaryProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
  onError?: (err: Error) => void;
}

interface GLBFallbackBoundaryState {
  hasError: boolean;
}

class GLBFallbackBoundary extends Component<GLBFallbackBoundaryProps, GLBFallbackBoundaryState> {
  state: GLBFallbackBoundaryState = { hasError: false };

  static getDerivedStateFromError(): GLBFallbackBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    this.props.onError?.(error);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

interface GLBInnerProps {
  url: string;
  scale?: number | [number, number, number];
  position?: [number, number, number];
  rotation?: [number, number, number];
  castShadow?: boolean;
  receiveShadow?: boolean;
}

function GLBInner({
  url,
  scale = 1,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  castShadow = true,
  receiveShadow = true,
}: GLBInnerProps): React.ReactElement {
  const gltf = useGLTF(url);
  const cloned = useMemo<Object3D>(() => {
    const clone = gltf.scene.clone(true);
    clone.traverse((child) => {
      if ('isMesh' in child && child.isMesh) {
        child.castShadow = castShadow;
        child.receiveShadow = receiveShadow;
      }
    });
    return clone;
  }, [gltf.scene, castShadow, receiveShadow]);

  return <primitive object={cloned} position={position} rotation={rotation} scale={scale} />;
}

export interface LazyGLBModelProps extends GLBInnerProps {
  /** Procedural geometry fallback displayed while loading or when the .glb fails/is missing. */
  fallback: React.ReactNode;
  onError?: (err: Error) => void;
}

/**
 * Drop-in loader for free/CC0 Blender-exported .glb/.gltf models placed in `/public/models/`.
 * Uses React.Suspense + ErrorBoundary so missing or broken assets safely render the procedural fallback.
 */
export function LazyGLBModel({ fallback, onError, ...innerProps }: LazyGLBModelProps): React.ReactElement {
  return (
    <GLBFallbackBoundary fallback={fallback} onError={onError}>
      <Suspense fallback={fallback}>
        <GLBInner {...innerProps} />
      </Suspense>
    </GLBFallbackBoundary>
  );
}
