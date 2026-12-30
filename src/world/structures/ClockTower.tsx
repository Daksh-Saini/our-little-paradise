import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../../config/theme';
import { CLOCK_TOWER_POS } from '../../config/worldLayout';
import { formatNewYearCountdownIst, getEffectiveIstHour, getIstDateParts, istClockControl } from '../../systems/istTime';
import { createClockFaceTexture, createRadialGlowTexture } from '../../systems/proceduralAssets';
import { skyCycleState } from '../../systems/skyCycle';

interface ClockHandRefs {
  hour: THREE.Group | null;
  minute: THREE.Group | null;
  second: THREE.Group | null;
}

const CLOCK_FACES: ReadonlyArray<{
  pos: readonly [number, number, number];
  rotY: number;
}> = [
  { pos: [0, 8.95, 1.59], rotY: 0 },
  { pos: [0, 8.95, -1.59], rotY: Math.PI },
  { pos: [1.59, 8.95, 0], rotY: Math.PI / 2 },
  { pos: [-1.59, 8.95, 0], rotY: -Math.PI / 2 },
];

const CROWN_SIGNS: ReadonlyArray<{
  pos: readonly [number, number, number];
  rotY: number;
}> = [
  { pos: [0, 0, 1.56], rotY: 0 },
  { pos: [0, 0, -1.56], rotY: Math.PI },
  { pos: [1.56, 0, 0], rotY: Math.PI / 2 },
  { pos: [-1.56, 0, 0], rotY: -Math.PI / 2 },
];

function drawCountdownMarquee(
  canvas: HTMLCanvasElement,
  text: string,
  isCelebration: boolean,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  // Deep midnight-plum marquee plaque
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#101836');
  grad.addColorStop(0.5, '#1d274e');
  grad.addColorStop(1, '#101836');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Ornamental gold frame
  ctx.strokeStyle = '#f2c878';
  ctx.lineWidth = 7;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.strokeStyle = 'rgba(255, 224, 152, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(17, 17, w - 34, h - 34);

  // Header label
  ctx.fillStyle = isCelebration ? '#ff9ec0' : '#f5cf76';
  ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isCelebration ? '✦  HAPPY NEW YEAR!  ✦' : '✦  NEW YEAR COUNTDOWN (IST)  ✦', w / 2, 42);

  // Glowing crisp digits ("DDd:HHh:MMm:SSs")
  ctx.shadowColor = 'rgba(255, 214, 118, 0.65)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#fff9eb';
  ctx.font = '700 48px "Plus Jakarta Sans", ui-monospace, monospace';
  ctx.fillText(text, w / 2, 102);
  ctx.shadowBlur = 0;
}

export function ClockTower(): React.ReactElement {
  const clockTex = useMemo(() => createClockFaceTexture(256), []);
  const glowTex = useMemo(
    () =>
      createRadialGlowTexture(
        'rgba(255, 232, 165, 0.95)',
        'rgba(255, 180, 74, 0.36)',
        'rgba(255, 120, 30, 0)',
        128,
      ),
    [],
  );

  const { countdownCanvas, countdownTex } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 152;
    const init = formatNewYearCountdownIst();
    drawCountdownMarquee(canvas, init.text, init.isCelebration);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return { countdownCanvas: canvas, countdownTex: tex };
  }, []);

  const handRefs = useRef<ClockHandRefs[]>([
    { hour: null, minute: null, second: null },
    { hour: null, minute: null, second: null },
    { hour: null, minute: null, second: null },
    { hour: null, minute: null, second: null },
  ]);
  const beaconRef = useRef<THREE.Mesh>(null);
  const bellRef = useRef<THREE.Group>(null);
  const towerLightRef = useRef<THREE.PointLight>(null);
  const lastCountdownTextRef = useRef('');

  useEffect(() => {
    return () => {
      clockTex.dispose();
      glowTex.dispose();
      countdownTex.dispose();
    };
  }, [clockTex, glowTex, countdownTex]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const nowMs = Date.now();

    // Update all 4 clock dials to real IST time (or timelapse hour when previewing)
    let hr = 0;
    let min = 0;
    let sec = 0;
    if (istClockControl.mode === 'timelapse') {
      const hFloat = getEffectiveIstHour(nowMs);
      hr = hFloat % 12;
      const mFloat = (hFloat - Math.floor(hFloat)) * 60;
      min = mFloat;
      sec = (mFloat - Math.floor(mFloat)) * 60;
    } else {
      const ist = getIstDateParts(nowMs);
      sec = ist.seconds + ist.ms / 1000;
      min = ist.minutes + sec / 60;
      hr = (ist.hours % 12) + min / 60;
    }

    const hAngle = -(hr / 12) * Math.PI * 2;
    const mAngle = -(min / 60) * Math.PI * 2;
    const sAngle = -(sec / 60) * Math.PI * 2;

    for (let i = 0; i < 4; i++) {
      const refs = handRefs.current[i];
      if (refs.hour) refs.hour.rotation.z = hAngle;
      if (refs.minute) refs.minute.rotation.z = mAngle;
      if (refs.second) refs.second.rotation.z = sAngle;
    }

    // Redraw tower top countdown marquee texture only once per second
    const cd = formatNewYearCountdownIst(nowMs);
    const cacheKey = `${cd.text}|${cd.isCelebration}`;
    if (cacheKey !== lastCountdownTextRef.current) {
      lastCountdownTextRef.current = cacheKey;
      drawCountdownMarquee(countdownCanvas, cd.text, cd.isCelebration);
      countdownTex.needsUpdate = true;
    }

    // Scale warm belfry point light smoothly with day/night cycle
    if (towerLightRef.current) {
      towerLightRef.current.intensity = 24 * (0.2 + 0.8 * skyCycleState.nightGlow);
    }

    // Gentle bell sway & star finial shimmer
    if (bellRef.current) {
      bellRef.current.rotation.z = Math.sin(t * 1.1) * 0.04;
    }
    if (beaconRef.current) {
      const pulse = 1 + Math.sin(t * 2.4) * 0.1;
      beaconRef.current.scale.setScalar(pulse);
    }
  });

  return (
    <group
      name="central-clock-tower"
      position={[CLOCK_TOWER_POS.x, CLOCK_TOWER_POS.y, CLOCK_TOWER_POS.z]}
    >
      {/* Tiered stone base plinth */}
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.5, 0.5, 4.5]} />
        <meshStandardMaterial color={PALETTE.plazaBorder} flatShading roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.0, 0.45, 4.0]} />
        <meshStandardMaterial color={PALETTE.towerTrim} flatShading roughness={0.86} />
      </mesh>

      {/* Main lower stone chamber */}
      <mesh position={[0, 3.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.35, 4.25, 3.35]} />
        <meshStandardMaterial color={PALETTE.towerStone} flatShading roughness={0.82} />
      </mesh>

      {/* Four corner stone buttresses / pilasters */}
      {[
        [-1.68, -1.68],
        [1.68, -1.68],
        [-1.68, 1.68],
        [1.68, 1.68],
      ].map(([cx, cz], idx) => (
        <group key={idx} position={[cx, 0, cz]}>
          <mesh position={[0, 2.95, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.58, 4.9, 0.58]} />
            <meshStandardMaterial color={PALETTE.towerTrim} flatShading roughness={0.85} />
          </mesh>
          <mesh position={[0, 6.95, 0]} castShadow>
            <boxGeometry args={[0.42, 4.1, 0.42]} />
            <meshStandardMaterial color={PALETTE.towerWood} flatShading roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Warm arched entrance doorway facing South promenade (+Z) */}
      <group position={[0, 0.95, 1.68]}>
        <mesh position={[0, 1.15, 0.04]} castShadow>
          <boxGeometry args={[1.45, 2.25, 0.24]} />
          <meshStandardMaterial color={PALETTE.towerWood} flatShading />
        </mesh>
        {/* Glowing doorway window insert */}
        <mesh position={[0, 1.2, 0.14]}>
          <boxGeometry args={[0.92, 1.75, 0.08]} />
          <meshBasicMaterial color="#ffd98a" fog={false} />
        </mesh>
        {/* Cross mullions */}
        <mesh position={[0, 1.2, 0.18]}>
          <boxGeometry args={[0.08, 1.8, 0.04]} />
          <meshStandardMaterial color={PALETTE.towerWood} />
        </mesh>
        <mesh position={[0, 1.25, 0.18]}>
          <boxGeometry args={[0.96, 0.08, 0.04]} />
          <meshStandardMaterial color={PALETTE.towerWood} />
        </mesh>
        {/* Little tiled porch awning */}
        <mesh position={[0, 2.48, 0.56]} rotation={[0.35, 0, 0]} castShadow>
          <boxGeometry args={[2.0, 0.16, 1.05]} />
          <meshStandardMaterial color={PALETTE.towerRoof} flatShading />
        </mesh>
        {/* Porch lantern & glow */}
        <mesh position={[0, 2.1, 0.66]}>
          <boxGeometry args={[0.24, 0.3, 0.24]} />
          <meshBasicMaterial color={PALETTE.warmBulb} fog={false} />
        </mesh>
        <sprite position={[0, 2.1, 0.72]} scale={[2.6, 2.6, 1]}>
          <spriteMaterial
            map={glowTex}
            transparent
            opacity={0.55}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
      </group>

      {/* Cozy lit windows on West, East, and North lower facades */}
      {[
        { pos: [1.7, 3.2, 0] as const, rotY: Math.PI / 2 },
        { pos: [-1.7, 3.2, 0] as const, rotY: -Math.PI / 2 },
        { pos: [0, 3.2, -1.7] as const, rotY: Math.PI },
      ].map((win, idx) => (
        <group key={idx} position={[win.pos[0], win.pos[1], win.pos[2]]} rotation={[0, win.rotY, 0]}>
          <mesh>
            <boxGeometry args={[0.92, 1.38, 0.12]} />
            <meshStandardMaterial color={PALETTE.towerWood} flatShading />
          </mesh>
          <mesh position={[0, 0, 0.04]}>
            <boxGeometry args={[0.68, 1.12, 0.08]} />
            <meshBasicMaterial color="#ffdc94" fog={false} />
          </mesh>
          <mesh position={[0, 0, 0.08]}>
            <boxGeometry args={[0.72, 0.08, 0.05]} />
            <meshStandardMaterial color={PALETTE.towerWood} />
          </mesh>
          <mesh position={[0, 0, 0.08]}>
            <boxGeometry args={[0.08, 1.15, 0.05]} />
            <meshStandardMaterial color={PALETTE.towerWood} />
          </mesh>
        </group>
      ))}

      {/* Decorative balcony cornice separating stone base from clock shaft */}
      <mesh position={[0, 5.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.2, 0.34, 4.2]} />
        <meshStandardMaterial color={PALETTE.towerTrim} flatShading roughness={0.8} />
      </mesh>
      {/* Timber balcony railings */}
      {[
        [0, 5.72, 1.98, 4.0, 0.12, 0.12],
        [0, 5.72, -1.98, 4.0, 0.12, 0.12],
        [1.98, 5.72, 0, 0.12, 0.12, 4.0],
        [-1.98, 5.72, 0, 0.12, 0.12, 4.0],
      ].map(([x, y, z, w, h, d], idx) => (
        <mesh key={idx} position={[x, y, z]}>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color={PALETTE.towerWood} flatShading />
        </mesh>
      ))}

      {/* Upper clock tower shaft */}
      <mesh position={[0, 7.9, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.05, 5.1, 3.05]} />
        <meshStandardMaterial color={PALETTE.towerStone} flatShading roughness={0.8} />
      </mesh>

      {/* Mid-shaft golden horizontal trim band */}
      <mesh position={[0, 6.75, 0]}>
        <boxGeometry args={[3.22, 0.18, 3.22]} />
        <meshStandardMaterial color={PALETTE.towerGold} flatShading metalness={0.45} roughness={0.4} />
      </mesh>

      {/* Upper cornice under lantern belfry */}
      <mesh position={[0, 10.65, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.65, 0.38, 3.65]} />
        <meshStandardMaterial color={PALETTE.towerTrim} flatShading roughness={0.82} />
      </mesh>

      {/* Four illuminated real-time ticking Clock Faces */}
      {CLOCK_FACES.map((face, idx) => (
        <group key={idx} position={[face.pos[0], face.pos[1], face.pos[2]]} rotation={[0, face.rotY, 0]}>
          {/* Brass bezel ring */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[1.22, 1.26, 0.12, 24]} />
            <meshStandardMaterial color={PALETTE.towerGold} metalness={0.55} roughness={0.35} />
          </mesh>
          {/* Warm glowing clock face dial */}
          <mesh position={[0, 0, 0.068]}>
            <circleGeometry args={[1.1, 24]} />
            <meshBasicMaterial map={clockTex} fog={false} />
          </mesh>
          {/* Hour hand */}
          <group
            ref={(el) => {
              handRefs.current[idx].hour = el;
            }}
            position={[0, 0, 0.095]}
          >
            <mesh position={[0, 0.25, 0]}>
              <boxGeometry args={[0.09, 0.56, 0.03]} />
              <meshBasicMaterial color={PALETTE.clockHand} />
            </mesh>
          </group>
          {/* Minute hand */}
          <group
            ref={(el) => {
              handRefs.current[idx].minute = el;
            }}
            position={[0, 0, 0.115]}
          >
            <mesh position={[0, 0.38, 0]}>
              <boxGeometry args={[0.06, 0.82, 0.03]} />
              <meshBasicMaterial color={PALETTE.clockHand} />
            </mesh>
          </group>
          {/* Second hand (delicate romantic gold/crimson) */}
          <group
            ref={(el) => {
              handRefs.current[idx].second = el;
            }}
            position={[0, 0, 0.13]}
          >
            <mesh position={[0, 0.36, 0]}>
              <boxGeometry args={[0.03, 0.86, 0.02]} />
              <meshBasicMaterial color="#b84a42" />
            </mesh>
          </group>
          {/* Center brass pin */}
          <mesh position={[0, 0, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 0.05, 8]} />
            <meshStandardMaterial color={PALETTE.towerGold} metalness={0.7} roughness={0.25} />
          </mesh>
          {/* Subtle face glow */}
          <sprite position={[0, 0, 0.22]} scale={[3.4, 3.4, 1]}>
            <spriteMaterial
              map={glowTex}
              transparent
              opacity={0.24}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </sprite>
        </group>
      ))}

      {/* Open Lantern Belfry / Cupola with swinging brass bell */}
      <group position={[0, 10.85, 0]}>
        {[
          [-1.08, -1.08],
          [1.08, -1.08],
          [-1.08, 1.08],
          [1.08, 1.08],
        ].map(([px, pz], idx) => (
          <mesh key={idx} position={[px, 1.15, pz]} castShadow>
            <boxGeometry args={[0.26, 2.3, 0.26]} />
            <meshStandardMaterial color={PALETTE.towerWood} flatShading />
          </mesh>
        ))}

        {/* Warm glowing belfry lantern core */}
        <mesh position={[0, 1.25, 0]}>
          <octahedronGeometry args={[0.62, 0]} />
          <meshBasicMaterial color="#ffe7a8" fog={false} />
        </mesh>
        <sprite position={[0, 1.25, 0]} scale={[7.2, 7.2, 1]}>
          <spriteMaterial
            map={glowTex}
            transparent
            opacity={0.58}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>

        {/* Golden hanging bell beneath the spire */}
        <group ref={bellRef} position={[0, 1.75, 0]}>
          <mesh position={[0, -0.45, 0]}>
            <cylinderGeometry args={[0.18, 0.48, 0.68, 8]} />
            <meshStandardMaterial color={PALETTE.towerGold} flatShading metalness={0.65} roughness={0.3} />
          </mesh>
        </group>

        {/* Hero warm dynamic pointLight washing the plaza & tower roof */}
        <pointLight ref={towerLightRef} position={[0, 1.2, 0]} color="#ffc873" intensity={24} distance={24} decay={1.6} />

        {/* === 4-Sided Illuminated New Year Countdown Crown on Top of the Tower === */}
        <group position={[0, 2.55, 0]} name="tower-countdown-crown">
          <mesh castShadow>
            <boxGeometry args={[3.06, 0.94, 3.06]} />
            <meshStandardMaterial color={PALETTE.towerRoof} flatShading roughness={0.75} />
          </mesh>
          <mesh position={[0, -0.5, 0]}>
            <boxGeometry args={[3.22, 0.14, 3.22]} />
            <meshStandardMaterial color={PALETTE.towerGold} flatShading metalness={0.55} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.5, 0]}>
            <boxGeometry args={[3.22, 0.14, 3.22]} />
            <meshStandardMaterial color={PALETTE.towerGold} flatShading metalness={0.55} roughness={0.35} />
          </mesh>
          {CROWN_SIGNS.map((sign, idx) => (
            <mesh key={idx} position={[sign.pos[0], sign.pos[1], sign.pos[2]]} rotation={[0, sign.rotY, 0]}>
              <planeGeometry args={[2.86, 0.82]} />
              <meshBasicMaterial map={countdownTex} fog={false} />
            </mesh>
          ))}
        </group>

        {/* Peaked slate-blue pyramid roof perched atop the countdown crown */}
        <mesh position={[0, 4.72, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[2.55, 3.3, 4]} />
          <meshStandardMaterial color={PALETTE.towerRoof} flatShading roughness={0.72} metalness={0.12} />
        </mesh>

        {/* Tall golden finial spire & glowing north star beacon */}
        <mesh position={[0, 6.92, 0]}>
          <cylinderGeometry args={[0.03, 0.11, 1.5, 6]} />
          <meshStandardMaterial color={PALETTE.towerGold} metalness={0.7} roughness={0.25} />
        </mesh>
        <mesh ref={beaconRef} position={[0, 7.78, 0]}>
          <octahedronGeometry args={[0.28, 0]} />
          <meshBasicMaterial color="#fff3bd" fog={false} />
        </mesh>
        <sprite position={[0, 7.78, 0]} scale={[3.2, 3.2, 1]}>
          <spriteMaterial
            map={glowTex}
            transparent
            opacity={0.72}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
      </group>
    </group>
  );
}
