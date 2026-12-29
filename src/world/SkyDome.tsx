import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LIGHTING, PALETTE } from '../config/theme';
import { createRadialGlowTexture, createRng } from '../systems/proceduralAssets';

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uGlow;
  uniform vec3 uMoonDir;
  varying vec3 vWorldDir;

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -0.2, 1.0);

    // Multi-band twilight gradient
    float t1 = smoothstep(-0.02, 0.28, h);
    float t2 = smoothstep(0.22, 0.85, h);
    vec3 col = mix(uHorizon, uMid, t1);
    col = mix(col, uZenith, t2);

    // Subtle dusty indigo-violet milky band diagonally across the night sky
    float band = 1.0 - smoothstep(0.0, 0.38, abs(dot(dir, normalize(vec3(0.42, 0.72, -0.35))) - 0.15));
    col += vec3(0.05, 0.06, 0.13) * band * smoothstep(0.02, 0.45, h);

    // Soft atmospheric moon halo in sky
    float moonDot = max(dot(dir, normalize(uMoonDir)), 0.0);
    col += uGlow * pow(moonDot, 6.0) * 0.42;
    col += vec3(0.85, 0.9, 1.0) * pow(moonDot, 64.0) * 0.35;

    // Subtle warm-violet horizon mist blending smoothly into fogged ocean
    float horizonGlow = exp(-abs(h - 0.04) * 10.5);
    col += vec3(0.05, 0.04, 0.1) * horizonGlow;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vColor = aColor;
    vTwinkle = 0.62 + 0.38 * sin(uTime * 1.45 + aPhase);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPixelRatio * vTwinkle;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STAR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = smoothstep(0.5, 0.05, d) * vTwinkle;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

function createMoonSurfaceTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size * 0.44, size * 0.42, size * 0.06, size * 0.5, size * 0.5, size * 0.52);
    grad.addColorStop(0, '#fffdf5');
    grad.addColorStop(0.65, '#f4ebd0');
    grad.addColorStop(1, '#d8d2bf');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle poetic moon mares (stylised craters)
    const rng = createRng(991);
    for (let i = 0; i < 16; i++) {
      const cx = size * (0.2 + rng() * 0.6);
      const cy = size * (0.2 + rng() * 0.6);
      const r = size * (0.04 + rng() * 0.1);
      ctx.fillStyle = `rgba(170, 174, 188, ${0.12 + rng() * 0.14})`;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function SkyDome(): React.ReactElement {
  const shootingRef = useRef<THREE.Mesh>(null);
  const shootState = useRef({
    timer: 3.5,
    active: false,
    progress: 0,
    start: new THREE.Vector3(),
    end: new THREE.Vector3(),
  });

  const moonPosition = useMemo(() => {
    const dir = new THREE.Vector3(...LIGHTING.moonDirection).normalize();
    return dir.multiplyScalar(116);
  }, []);

  const skyMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new THREE.Color(PALETTE.skyZenith) },
        uMid: { value: new THREE.Color(PALETTE.skyMid) },
        uHorizon: { value: new THREE.Color(PALETTE.skyHorizon) },
        uGlow: { value: new THREE.Color(PALETTE.skyGlow) },
        uMoonDir: { value: new THREE.Vector3(...LIGHTING.moonDirection).normalize() },
      },
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
    });
  }, []);

  const { starGeometry, starMaterial } = useMemo(() => {
    const count = 950;
    const rng = createRng(2026);
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    const palette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#cfe0ff'),
      new THREE.Color('#ffe9c2'),
      new THREE.Color('#e3d4ff'),
    ];

    for (let i = 0; i < count; i++) {
      const u = rng();
      const v = rng();
      const theta = u * Math.PI * 2;
      // Keep stars cleanly above the horizon band
      const phi = Math.acos(0.08 + v * 0.92);
      const radius = 128 + rng() * 14;

      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi);
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

      sizes[i] = rng() > 0.92 ? 4.2 + rng() * 2.2 : 1.7 + rng() * 2.1;
      phases[i] = rng() * Math.PI * 2;

      const c = palette[Math.floor(rng() * palette.length)];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: STAR_VERTEX_SHADER,
      fragmentShader: STAR_FRAGMENT_SHADER,
    });

    return { starGeometry: geo, starMaterial: mat };
  }, []);

  const moonTexture = useMemo(() => createMoonSurfaceTexture(), []);
  const moonHaloTexture = useMemo(
    () =>
      createRadialGlowTexture(
        'rgba(255, 248, 224, 0.92)',
        'rgba(176, 206, 255, 0.34)',
        'rgba(120, 160, 230, 0)',
        256,
      ),
    [],
  );

  // Soft stylised low-poly clouds drifting high overhead
  const cloudData = useMemo(() => {
    const rng = createRng(552);
    return Array.from({ length: 10 }, (_, idx) => {
      const a = (idx / 10) * Math.PI * 2 + rng() * 0.4;
      const dist = 56 + rng() * 38;
      return {
        x: Math.cos(a) * dist,
        y: 26 + rng() * 14,
        z: Math.sin(a) * dist,
        scale: 1.8 + rng() * 1.6,
        rotY: rng() * Math.PI,
      };
    });
  }, []);

  const cloudsRef = useRef<THREE.Group>(null);

  useEffect(() => {
    return () => {
      skyMaterial.dispose();
      starGeometry.dispose();
      starMaterial.dispose();
      moonTexture.dispose();
      moonHaloTexture.dispose();
    };
  }, [skyMaterial, starGeometry, starMaterial, moonTexture, moonHaloTexture]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    starMaterial.uniforms.uTime.value = state.clock.elapsedTime;

    if (cloudsRef.current) {
      cloudsRef.current.rotation.y += dt * 0.008;
    }

    // Occasional gentle shooting star across the night sky
    const shoot = shootState.current;
    const mesh = shootingRef.current;
    if (mesh) {
      if (!shoot.active) {
        shoot.timer -= dt;
        mesh.visible = false;
        if (shoot.timer <= 0) {
          shoot.active = true;
          shoot.progress = 0;
          const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
          const r = 98;
          shoot.start.set(Math.cos(angle) * r - 18, 42 + Math.random() * 18, Math.sin(angle) * r);
          shoot.end.copy(shoot.start).add(new THREE.Vector3(38, -22, 8));
        }
      } else {
        shoot.progress += dt * 1.15;
        if (shoot.progress >= 1) {
          shoot.active = false;
          shoot.timer = 7 + Math.random() * 9;
          mesh.visible = false;
        } else {
          mesh.visible = true;
          mesh.position.lerpVectors(shoot.start, shoot.end, shoot.progress);
          mesh.lookAt(shoot.end);
          const fade = Math.sin(shoot.progress * Math.PI);
          const mat = mesh.material as THREE.MeshBasicMaterial;
          mat.opacity = fade * 0.9;
        }
      }
    }
  });

  return (
    <group name="sky-dome">
      {/* Night sky gradient sphere */}
      <mesh material={skyMaterial} frustumCulled={false}>
        <sphereGeometry args={[148, 32, 20]} />
      </mesh>

      {/* Twinkling starfield */}
      <points geometry={starGeometry} material={starMaterial} frustumCulled={false} />

      {/* Luminous Moon + soft atmospheric corona */}
      <group position={[moonPosition.x, moonPosition.y, moonPosition.z]}>
        <mesh>
          <sphereGeometry args={[7.8, 24, 24]} />
          <meshBasicMaterial map={moonTexture} fog={false} />
        </mesh>
        <sprite scale={[38, 38, 1]}>
          <spriteMaterial
            map={moonHaloTexture}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            fog={false}
            opacity={0.78}
          />
        </sprite>
      </group>

      {/* Subtle moonlit low-poly drifting cloud puffs */}
      <group ref={cloudsRef}>
        {cloudData.map((c, idx) => (
          <group key={idx} position={[c.x, c.y, c.z]} rotation={[0, c.rotY, 0]} scale={[c.scale * 1.8, c.scale * 0.55, c.scale]}>
            <mesh position={[0, 0, 0]}>
              <icosahedronGeometry args={[2.3, 0]} />
              <meshBasicMaterial color="#25365e" transparent opacity={0.34} fog={false} />
            </mesh>
            <mesh position={[1.9, -0.3, 0.4]} scale={0.72}>
              <icosahedronGeometry args={[2.0, 0]} />
              <meshBasicMaterial color="#1f2f52" transparent opacity={0.3} fog={false} />
            </mesh>
            <mesh position={[-1.8, -0.35, -0.2]} scale={0.68}>
              <icosahedronGeometry args={[1.9, 0]} />
              <meshBasicMaterial color="#2d416e" transparent opacity={0.3} fog={false} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Occasional shooting star streak */}
      <mesh ref={shootingRef} visible={false}>
        <boxGeometry args={[0.14, 0.14, 7.5]} />
        <meshBasicMaterial color="#fff8e0" transparent opacity={0} blending={THREE.AdditiveBlending} fog={false} />
      </mesh>
    </group>
  );
}
