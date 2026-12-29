export type BiomeType =
  | 'deep-ocean'
  | 'shallow'
  | 'sand'
  | 'grass'
  | 'rock'
  | 'path'
  | 'plaza'
  | 'bridge'
  | 'pier';

export interface CircleCollider {
  id: string;
  kind: 'circle';
  x: number;
  z: number;
  radius: number;
}

export interface BoxCollider {
  id: string;
  kind: 'box';
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  rotY?: number;
}

export type Collider = CircleCollider | BoxCollider;

export interface TreeSpec {
  id: string;
  x: number;
  z: number;
  scale: number;
  rotY: number;
  lean: number;
  variant: 'tall' | 'curved' | 'twin' | 'short';
}

export interface LampSpec {
  id: string;
  x: number;
  z: number;
  rotY?: number;
  variant: 'post' | 'bollard' | 'hanging';
  baseY?: number;
  castDynamicLight?: boolean;
}

export interface BenchSpec {
  id: string;
  x: number;
  z: number;
  rotY: number;
  baseY?: number;
}

export interface RockSpec {
  id: string;
  x: number;
  z: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotY: number;
  isCliff?: boolean;
}

export interface FlowerClusterSpec {
  x: number;
  z: number;
  color: string;
  scale: number;
  count: number;
}

export interface BushSpec {
  x: number;
  z: number;
  scale: number;
  rotY: number;
  hasBlossoms?: boolean;
}

export interface PathSegment {
  points: ReadonlyArray<readonly [number, number]>;
  width: number;
}

export interface BuildingSite {
  id: string;
  x: number;
  z: number;
  elevation: number;
  radius: number;
  blendWidth: number;
  rotY: number;
}

export type CameraMode = 'follow' | 'overview';

export interface PlayerHudState {
  isMoving: boolean;
  isRunning: boolean;
  biome: BiomeType;
  fps: number;
}

export interface Vec2 {
  x: number;
  z: number;
}
