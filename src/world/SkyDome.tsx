import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../config/theme';
import { skyCycleState } from '../systems/skyCycle';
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
  uniform vec3 uSunDir;
  uniform float uSunOpacity;
  uniform vec3 uMoonDir;
  uniform float uMoonOpacity;
  uniform float uStarAlpha;
  varying vec3 vWorldDir;

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -0.2, 1.0);

    // Multi-band dynamic sky gradient (Dawn / Day / Sunset / Night)
    float t1 = smoothstep(-0.02, 0.28, h);
    float t2 = smoothstep(0.22, 0.85, h);
    vec3 col = mix(uHorizon, uMid, t1);
    col = mix(col, uZenith, t2);

    // Subtle dusty indigo-violet milky band visible mainly at night
    float band = 1.0 - smoothstep(0.0, 0.38, abs(dot(dir, normalize(vec3(0.42, 0.72, -0.35))) - 0.15));
    col += vec3(0.05, 0.06, 0.13) * band * smoothstep(0.02, 0.45, h) * uStarAlpha;

    // Warm atmospheric solar scattering around rising/setting Sun
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    col += uGlow * pow(sunDot, 4.0) * 0.45 * clamp(uSunOpacity + 0.35, 0.0, 1.0);
    col += vec3(1.0, 0.86, 0.62) * pow(sunDot, 36.0) * 0.42 * uSunOpacity;

    // Soft silver-blue atmospheric moon halo
    float moonDot = max(dot(dir, normalize(uMoonDir)), 0.0);
    col += uGlow * pow(moonDot, 8.0) * 0.28 * uMoonOpacity;
    col += vec3(0.85, 0.9, 1.0) * pow(moonDot, 64.0) * 0.3 * uMoonOpacity;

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
  uniform float uGlobalAlpha;
  varying vec3 vColor;
  varying float vTwinkle;
  void main() {
    if (uGlobalAlpha <= 0.01) discard;
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = smoothstep(0.5, 0.05, d) * vTwinkle * uGlobalAlpha;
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
  const sunGroupRef = useRef<THREE.Group>(null);
  const sunMeshMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const sunHaloMatRef = useRef<THREE.SpriteMaterial>(null);
  const moonGroupRef = useRef<THREE.Group>(null);
  const moonMeshMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const moonHaloMatRef = useRef<THREE.SpriteMaterial>(null);
  const cloudsRef = useRef<THREE.Group>(null);
  const cloudMatsRef = useRef<THREE.MeshBasicMaterial[]>([]);
  const shootingRef = useRef<THREE.Mesh>(null);

  const shootState = useRef({
    timer: 3.5,
    active: false,
    progress: 0,
    start: new THREE.Vector3(),
    end: new THREE.Vector3(),
  });

  const skyMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new THREE.Color(PALETTE.skyZenith) },
        uMid: { value: new THREE.Color(PALETTE.skyMid) },
        uHorizon: { value: new THREE.Color(PALETTE.skyHorizon) },
        uGlow: { value: new THREE.Color(PALETTE.skyGlow) },
        uSunDir: { value: new THREE.Vector3(1, -0.5, -0.5).normalize() },
        uSunOpacity: { value: 0 },
        uMoonDir: { value: new THREE.Vector3(0.4, 0.3, -0.8).normalize() },
        uMoonOpacity: { value: 1 },
        uStarAlpha: { value: 1 },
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
        uGlobalAlpha: { value: 1 },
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
  const sunHaloTexture = useMemo(
    () =>
      createRadialGlowTexture(
        'rgba(255, 245, 200, 0.98)',
        'rgba(255, 190, 96, 0.48)',
        'rgba(255, 128, 60, 0)',
        256,
      ),
    [],
  );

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

  useEffect(() => {
    return () => {
      skyMaterial.dispose();
      starGeometry.dispose();
      starMaterial.dispose();
      moonTexture.dispose();
      moonHaloTexture.dispose();
      sunHaloTexture.dispose();
    };
  }, [skyMaterial, starGeometry, starMaterial, moonTexture, moonHaloTexture, sunHaloTexture]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    starMaterial.uniforms.uTime.value = state.clock.elapsedTime;
    starMaterial.uniforms.uGlobalAlpha.value = skyCycleState.starAlpha;

    // Update dynamic sky gradient uniforms from IST SkyCycle
    skyMaterial.uniforms.uZenith.value.copy(skyCycleState.zenith);
    skyMaterial.uniforms.uMid.value.copy(skyCycleState.mid);
    skyMaterial.uniforms.uHorizon.value.copy(skyCycleState.horizon);
    skyMaterial.uniforms.uGlow.value.copy(skyCycleState.glow);
    skyMaterial.uniforms.uSunDir.value.copy(skyCycleState.sunDir);
    skyMaterial.uniforms.uSunOpacity.value = skyCycleState.sunOpacity;
    skyMaterial.uniforms.uMoonDir.value.copy(skyCycleState.moonDir);
    skyMaterial.uniforms.uMoonOpacity.value = skyCycleState.moonOpacity;
    skyMaterial.uniforms.uStarAlpha.value = skyCycleState.starAlpha;

    // Animate Sunrise / Sunset Sun orb & corona along solar arc
    if (sunGroupRef.current) {
      sunGroupRef.current.position.copy(skyCycleState.sunDir).multiplyScalar(114);
      sunGroupRef.current.visible = skyCycleState.sunOpacity > 0.01;
      if (sunMeshMatRef.current) {
        // Warmer amber-coral at low sunrise/sunset elevation, luminous pale gold at noon
        const warmth = 1 - Math.min(1, Math.max(0, skyCycleState.sunDir.y / 0.45));
        sunMeshMatRef.current.color.set('#fff5d6').lerp(new THREE.Color('#ff8e52'), warmth * 0.72);
        sunMeshMatRef.current.opacity = skyCycleState.sunOpacity;
      }
      if (sunHaloMatRef.current) {
        sunHaloMatRef.current.opacity = skyCycleState.sunOpacity * 0.88;
      }
    }

    // Animate Moonrise / Moonset along lunar arc
    if (moonGroupRef.current) {
      moonGroupRef.current.position.copy(skyCycleState.moonDir).multiplyScalar(116);
      moonGroupRef.current.visible = skyCycleState.moonOpacity > 0.01;
      if (moonMeshMatRef.current) {
        moonMeshMatRef.current.opacity = skyCycleState.moonOpacity;
      }
      if (moonHaloMatRef.current) {
        moonHaloMatRef.current.opacity = skyCycleState.moonOpacity * 0.78;
      }
    }

    // Tint clouds gently across sunrise, day, sunset, and night
    if (cloudsRef.current) {
      cloudsRef.current.rotation.y += dt * 0.008;
      for (let i = 0; i < cloudMatsRef.current.length; i++) {
        const mat = cloudMatsRef.current[i];
        if (mat) mat.color.copy(skyCycleState.cloudColor);
      }
    }

    // Occasional shooting star (nighttime only)
    const shoot = shootState.current;
    const mesh = shootingRef.current;
    if (mesh) {
      if (skyCycleState.starAlpha < 0.3) {
        mesh.visible = false;
      } else if (!shoot.active) {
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
          const fade = Math.sin(shoot.progress * Math.PI) * skyCycleState.starAlpha;
          const mat = mesh.material as THREE.MeshBasicMaterial;
          mat.opacity = fade * 0.9;
        }
      }
    }
  });

  return (
    <group name="sky-dome">
      {/* Dynamic sky gradient sphere */}
      <mesh material={skyMaterial} frustumCulled={false}>
        <sphereGeometry args={[148, 32, 20]} />
      </mesh>

      {/* Twinkling starfield */}
      <points geometry={starGeometry} material={starMaterial} frustumCulled={false} />

      {/* Animated Sun (Sunrise -> Tropical Day -> Sunset) */}
      <group ref={sunGroupRef}>
        <mesh>
          <sphereGeometry args={[7.2, 24, 24]} />
          <meshBasicMaterial ref={sunMeshMatRef} color="#fff2c4" transparent fog={false} />
        </mesh>
        <sprite scale={[46, 46, 1]}>
          <spriteMaterial
            ref={sunHaloMatRef}
            map={sunHaloTexture}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            fog={false}
            opacity={0.85}
          />
        </sprite>
      </group>

      {/* Animated Moon (Moonrise -> Starry Night -> Moonset) */}
      <group ref={moonGroupRef}>
        <mesh>
          <sphereGeometry args={[7.8, 24, 24]} />
          <meshBasicMaterial ref={moonMeshMatRef} map={moonTexture} transparent fog={false} />
        </mesh>
        <sprite scale={[38, 38, 1]}>
          <spriteMaterial
            ref={moonHaloMatRef}
            map={moonHaloTexture}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            fog={false}
            opacity={0.78}
          />
        </sprite>
      </group>

      {/* Drifting low-poly clouds smoothly tinted to the current time of day */}
      <group ref={cloudsRef}>
        {cloudData.map((c, idx) => (
          <group
            key={idx}
            position={[c.x, c.y, c.z]}
            rotation={[0, c.rotY, 0]}
            scale={[c.scale * 1.8, c.scale * 0.55, c.scale]}
          >
            <mesh position={[0, 0, 0]}>
              <icosahedronGeometry args={[2.3, 0]} />
              <meshBasicMaterial
                ref={(el) => {
                  if (el) cloudMatsRef.current[idx * 3] = el;
                }}
                color="#25365e"
                transparent
                opacity={0.38}
                fog={false}
              />
            </mesh>
            <mesh position={[1.9, -0.3, 0.4]} scale={0.72}>
              <icosahedronGeometry args={[2.0, 0]} />
              <meshBasicMaterial
                ref={(el) => {
                  if (el) cloudMatsRef.current[idx * 3 + 1] = el;
                }}
                color="#25365e"
                transparent
                opacity={0.34}
                fog={false}
              />
            </mesh>
            <mesh position={[-1.8, -0.35, -0.2]} scale={0.68}>
              <icosahedronGeometry args={[1.9, 0]} />
              <meshBasicMaterial
                ref={(el) => {
                  if (el) cloudMatsRef.current[idx * 3 + 2] = el;
                }}
                color="#25365e"
                transparent
                opacity={0.34}
                fog={false}
              />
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
