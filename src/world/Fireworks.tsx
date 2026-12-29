import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ambientAudio } from '../systems/ambientAudio';
import { fireworksControl } from '../ui/useInputStore';

const MAX_PARTICLES = 620;
const FIREWORK_COLORS = [
  new THREE.Color('#ffd97d'), // Warm gold
  new THREE.Color('#ff9bb8'), // Romantic rose
  new THREE.Color('#8cd6ff'), // Starlight cyan
  new THREE.Color('#c8a8ff'), // Twilight lavender
  new THREE.Color('#ffb27d'), // Peach coral
  new THREE.Color('#fff5cc'), // Champagne spark
];

interface Spark {
  active: boolean;
  isRocket: boolean;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  g: number;
  b: number;
}

const VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute float aAlpha;
  attribute float aSize;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * uPixelRatio * (180.0 / max(-mvPos.z, 1.0)), 1.0, 26.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float glow = smoothstep(0.5, 0.04, d);
    gl_FragColor = vec4(vColor, glow * vAlpha);
  }
`;

export function isMidnightFireworksTime(date = new Date()): boolean {
  // Runs automatically every day from 12:00 AM to 12:05 AM local time!
  return date.getHours() === 0 && date.getMinutes() < 5;
}

interface FireworksProps {
  onShowActiveChange?: (active: boolean) => void;
}

export function Fireworks({ onShowActiveChange }: FireworksProps): React.ReactElement {
  const sparksRef = useRef<Spark[]>(
    Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      isRocket: false,
      age: 0,
      life: 1,
      x: 0,
      y: -100,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      r: 1,
      g: 1,
      b: 1,
    })),
  );
  const launchTimerRef = useRef(0.2);
  const wasActiveRef = useRef(false);
  const cursorRef = useRef(0);

  const { geometry, material } = useMemo(() => {
    const positions = new Float32Array(MAX_PARTICLES * 3);
    const colors = new Float32Array(MAX_PARTICLES * 3);
    const alphas = new Float32Array(MAX_PARTICLES);
    const sizes = new Float32Array(MAX_PARTICLES);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
    });

    return { geometry: geo, material: mat };
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  const allocSpark = (): Spark => {
    const list = sparksRef.current;
    const idx = cursorRef.current % MAX_PARTICLES;
    cursorRef.current = idx + 1;
    return list[idx];
  };

  const spawnBurst = (bx: number, by: number, bz: number) => {
    const primary = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
    const secondary = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
    const count = 46;

    for (let i = 0; i < count; i++) {
      const s = allocSpark();
      const phi = Math.acos(1 - 2 * ((i + 0.5) / count));
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const spd = 4.6 + Math.random() * 4.4;
      const c = i % 3 === 0 ? secondary : primary;

      s.active = true;
      s.isRocket = false;
      s.age = 0;
      s.life = 1.45 + Math.random() * 0.7;
      s.x = bx;
      s.y = by;
      s.z = bz;
      s.vx = Math.sin(phi) * Math.cos(theta) * spd;
      s.vy = Math.cos(phi) * spd + 0.6;
      s.vz = Math.sin(phi) * Math.sin(theta) * spd;
      s.r = c.r;
      s.g = c.g;
      s.b = c.b;
    }

    ambientAudio.playFireworkBurst();
  };

  const launchRocket = () => {
    // Launch dramatically behind the Clock Tower & over the shimmering lagoon sky
    const s = allocSpark();
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.15;
    const dist = 20 + Math.random() * 14;
    s.active = true;
    s.isRocket = true;
    s.age = 0;
    s.life = 0.85 + Math.random() * 0.45;
    s.x = Math.cos(angle) * dist + (Math.random() - 0.5) * 6;
    s.y = 1.2;
    s.z = Math.sin(angle) * dist - 4;
    s.vx = (Math.random() - 0.5) * 2.2;
    s.vy = 18.5 + Math.random() * 6.5;
    s.vz = (Math.random() - 0.5) * 2.2;
    s.r = 1.0;
    s.g = 0.92;
    s.b = 0.72;
  };

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const nowMs = Date.now();
    const showActive =
      fireworksControl.forcePreview ||
      nowMs < fireworksControl.manualActiveUntil ||
      isMidnightFireworksTime();

    if (showActive !== wasActiveRef.current) {
      wasActiveRef.current = showActive;
      onShowActiveChange?.(showActive);
      if (showActive) launchRocket();
    }

    if (showActive) {
      launchTimerRef.current -= dt;
      if (launchTimerRef.current <= 0) {
        launchRocket();
        if (Math.random() > 0.55) launchRocket(); // Occasional romantic twin burst!
        launchTimerRef.current = 0.7 + Math.random() * 0.85;
      }
    }

    const posAttr = geometry.attributes.position as THREE.BufferAttribute;
    const colAttr = geometry.attributes.aColor as THREE.BufferAttribute;
    const alphaAttr = geometry.attributes.aAlpha as THREE.BufferAttribute;
    const sizeAttr = geometry.attributes.aSize as THREE.BufferAttribute;

    const list = sparksRef.current;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const s = list[i];
      if (!s.active) {
        posAttr.setXYZ(i, 0, -100, 0);
        alphaAttr.setX(i, 0);
        sizeAttr.setX(i, 1);
        continue;
      }

      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        if (s.isRocket) {
          spawnBurst(s.x, s.y, s.z);
        }
        alphaAttr.setX(i, 0);
        continue;
      }

      if (s.isRocket) {
        s.vy -= 2.4 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        posAttr.setXYZ(i, s.x, s.y, s.z);
        colAttr.setXYZ(i, s.r, s.g, s.b);
        alphaAttr.setX(i, 0.96);
        sizeAttr.setX(i, 2.8);
      } else {
        const drag = 1 - dt * 1.45;
        s.vx *= drag;
        s.vy = s.vy * drag - 4.2 * dt;
        s.vz *= drag;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        const progress = s.age / s.life;
        const twinkle = 0.78 + 0.22 * Math.sin(s.age * 24 + i);
        posAttr.setXYZ(i, s.x, s.y, s.z);
        colAttr.setXYZ(i, s.r, s.g, s.b);
        alphaAttr.setX(i, Math.max(0, (1 - progress * progress) * twinkle));
        sizeAttr.setX(i, (1 - progress * 0.65) * 3.1);
      }
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    alphaAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
  });

  return (
    <points name="midnight-fireworks" geometry={geometry} material={material} frustumCulled={false} />
  );
}
