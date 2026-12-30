import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LIGHTING, PALETTE } from '../config/theme';
import { clamp, getTerrainHeight } from '../systems/islandMath';
import { skyCycleState } from '../systems/skyCycle';

const HEIGHT_MAP_SIZE = 128;
const HEIGHT_MAP_SPAN = 84; // covers x, z in [-42, +42]

const OCEAN_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uHeightMap;
  uniform float uMapSpan;
  varying vec3 vWorldPos;
  varying float vWave;

  void main() {
    vec3 p = position;
    vec4 wp = modelMatrix * vec4(p, 1.0);

    vec2 uv = (wp.xz + vec2(uMapSpan * 0.5)) / uMapSpan;
    float bedH = -3.0;
    if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) {
      bedH = texture2D(uHeightMap, uv).r * 10.0 - 4.0;
    }
    float depth = -bedH;
    float shoreCalm = smoothstep(0.18, 1.45, max(depth, 0.0));

    float w1 = sin(wp.x * 0.24 + uTime * 1.05) * cos(wp.z * 0.21 + uTime * 0.72) * 0.1;
    float w2 = sin((wp.x * 0.42 - wp.z * 0.36) + uTime * 1.45) * 0.05;
    float w3 = cos((wp.x * 0.12 + wp.z * 0.18) - uTime * 0.65) * 0.07;
    float wave = (w1 + w2 + w3) * shoreCalm;

    float dist = length(wp.xz);
    float fade = 1.0 - smoothstep(46.0, 128.0, dist);
    wp.y += wave * fade;

    vWorldPos = wp.xyz;
    vWave = wave * fade;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const OCEAN_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uHeightMap;
  uniform float uMapSpan;
  uniform vec3 uDeepColor;
  uniform vec3 uMidColor;
  uniform vec3 uShallowColor;
  uniform vec3 uFoamColor;
  uniform vec3 uSkyReflect;
  uniform vec3 uLightDir;
  uniform vec3 uLightColor;
  uniform float uNightGlow;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;

  varying vec3 vWorldPos;
  varying float vWave;

  void main() {
    vec3 dx = dFdx(vWorldPos);
    vec3 dy = dFdy(vWorldPos);
    vec3 normal = normalize(cross(dx, dy));

    vec2 uv = (vWorldPos.xz + vec2(uMapSpan * 0.5)) / uMapSpan;
    float heightEncoded = 0.0;
    if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) {
      heightEncoded = texture2D(uHeightMap, uv).r;
    }
    float bedH = heightEncoded * 10.0 - 4.0;
    float depth = -bedH;

    float shallowFactor = 1.0 - smoothstep(0.0, 2.4, max(depth, 0.0));
    float midFactor = 1.0 - smoothstep(1.2, 6.4, max(depth, 0.0));
    vec3 baseColor = mix(uDeepColor, uMidColor, midFactor);
    baseColor = mix(baseColor, uShallowColor, shallowFactor * 0.88);

    baseColor += vec3(0.05, 0.09, 0.13) * smoothstep(0.02, 0.2, vWave);

    float lap = sin(depth * 13.0 - uTime * 2.1) * 0.5 + 0.5;
    float innerFoam = (1.0 - smoothstep(-0.04, 0.34, depth)) * smoothstep(-0.22, 0.02, depth);
    float outerRipple = smoothstep(0.58, 0.94, lap) * (1.0 - smoothstep(0.18, 1.1, depth)) * 0.44;
    float foam = clamp(innerFoam * 0.8 + outerRipple, 0.0, 1.0);
    baseColor = mix(baseColor, uFoamColor, foam);

    // Specular shimmer path tracking the active Sun (sunrise/day/sunset) or Moon (night)
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 lightDir = normalize(uLightDir);
    vec3 halfVec = normalize(lightDir + viewDir);
    float specWide = pow(max(dot(normal, halfVec), 0.0), 16.0) * 0.34;
    float specSharp = pow(max(dot(normal, halfVec), 0.0), 84.0) * 0.95;

    float s1 = sin(vWorldPos.x * 1.43 + vWorldPos.z * 0.91 + uTime * 1.35);
    float s2 = sin(vWorldPos.x * -0.87 + vWorldPos.z * 1.71 - uTime * 1.15);
    float s3 = cos(vWorldPos.x * 0.54 - vWorldPos.z * 1.18 + uTime * 0.92);
    float glint = smoothstep(0.62, 0.96, s1 * s2 + s3 * 0.35) * specWide * 1.85;

    float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.0);
    vec3 col = mix(baseColor, uSkyReflect, fresnel * 0.48);
    col += uLightColor * (specWide + specSharp + glint);

    // Warm island lantern reflections near pier & bridge (brightest at night/dusk)
    float pierGlow = exp(-length(vWorldPos.xz - vec2(0.0, 27.0)) * 0.14);
    col += vec3(0.3, 0.19, 0.08) * pierGlow * 0.46 * uNightGlow;
    float bridgeGlow = exp(-length(vWorldPos.xz - vec2(15.8, 3.5)) * 0.18);
    col += vec3(0.34, 0.21, 0.09) * bridgeGlow * 0.46 * uNightGlow;

    float camDist = length(cameraPosition - vWorldPos);
    float fogFactor = smoothstep(uFogNear, uFogFar, camDist);
    col = mix(col, uFogColor, fogFactor);

    float worldDist = length(vWorldPos.xz);
    float edgeFade = 1.0 - smoothstep(105.0, 148.0, worldDist);
    gl_FragColor = vec4(col, 0.96 * edgeFade);
  }
`;

export function Ocean(): React.ReactElement {
  const heightMapTexture = useMemo(() => {
    const data = new Uint8Array(HEIGHT_MAP_SIZE * HEIGHT_MAP_SIZE * 4);
    for (let z = 0; z < HEIGHT_MAP_SIZE; z++) {
      for (let x = 0; x < HEIGHT_MAP_SIZE; x++) {
        const wx = (x / (HEIGHT_MAP_SIZE - 1) - 0.5) * HEIGHT_MAP_SPAN;
        const wz = (z / (HEIGHT_MAP_SIZE - 1) - 0.5) * HEIGHT_MAP_SPAN;
        const h = getTerrainHeight(wx, wz);
        const encoded = Math.round(clamp((h + 4.0) / 10.0, 0, 1) * 255);
        const idx = (z * HEIGHT_MAP_SIZE + x) * 4;
        data[idx] = encoded;
        data[idx + 1] = encoded;
        data[idx + 2] = encoded;
        data[idx + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, HEIGHT_MAP_SIZE, HEIGHT_MAP_SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  }, []);

  const oceanMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      uniforms: {
        uTime: { value: 0 },
        uHeightMap: { value: heightMapTexture },
        uMapSpan: { value: HEIGHT_MAP_SPAN },
        uDeepColor: { value: new THREE.Color(PALETTE.waterDeep) },
        uMidColor: { value: new THREE.Color(PALETTE.waterMid) },
        uShallowColor: { value: new THREE.Color(PALETTE.waterShallow) },
        uFoamColor: { value: new THREE.Color(PALETTE.waterFoam) },
        uSkyReflect: { value: new THREE.Color('#30528f') },
        uLightDir: { value: new THREE.Vector3(...LIGHTING.moonDirection).normalize() },
        uLightColor: { value: new THREE.Color('#d6e6ff') },
        uNightGlow: { value: 1 },
        uFogColor: { value: new THREE.Color(PALETTE.fogColor) },
        uFogNear: { value: LIGHTING.fogNear },
        uFogFar: { value: LIGHTING.fogFar },
      },
      vertexShader: OCEAN_VERTEX_SHADER,
      fragmentShader: OCEAN_FRAGMENT_SHADER,
    });
  }, [heightMapTexture]);

  useEffect(() => {
    return () => {
      oceanMaterial.dispose();
      heightMapTexture.dispose();
    };
  }, [oceanMaterial, heightMapTexture]);

  useFrame((state) => {
    oceanMaterial.uniforms.uTime.value = state.clock.elapsedTime;
    oceanMaterial.uniforms.uDeepColor.value.copy(skyCycleState.waterDeep);
    oceanMaterial.uniforms.uMidColor.value.copy(skyCycleState.waterMid);
    oceanMaterial.uniforms.uShallowColor.value.copy(skyCycleState.waterShallow);
    oceanMaterial.uniforms.uSkyReflect.value.copy(skyCycleState.waterReflect);
    oceanMaterial.uniforms.uFogColor.value.copy(skyCycleState.fog);
    oceanMaterial.uniforms.uLightDir.value.copy(skyCycleState.keyLightDir);
    oceanMaterial.uniforms.uLightColor.value.copy(skyCycleState.keyColor);
    oceanMaterial.uniforms.uNightGlow.value = skyCycleState.nightGlow;
  });

  return (
    <group name="ocean">
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} material={oceanMaterial} receiveShadow={false}>
        <planeGeometry args={[310, 310, 120, 120]} />
      </mesh>
    </group>
  );
}
