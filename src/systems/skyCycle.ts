import * as THREE from 'three';

interface SkyKeyframe {
  hour: number;
  zenith: THREE.Color;
  mid: THREE.Color;
  horizon: THREE.Color;
  glow: THREE.Color;
  fog: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiInt: number;
  ambInt: number;
  keyColor: THREE.Color;
  keyInt: number;
  fillColor: THREE.Color;
  fillInt: number;
  waterDeep: THREE.Color;
  waterMid: THREE.Color;
  waterShallow: THREE.Color;
  waterReflect: THREE.Color;
  cloudColor: THREE.Color;
  starAlpha: number;
  nightGlow: number;
}

function kf(
  hour: number,
  zenith: string,
  mid: string,
  horizon: string,
  glow: string,
  fog: string,
  hemiSky: string,
  hemiGround: string,
  hemiInt: number,
  ambInt: number,
  keyColor: string,
  keyInt: number,
  fillColor: string,
  fillInt: number,
  waterDeep: string,
  waterMid: string,
  waterShallow: string,
  waterReflect: string,
  cloudColor: string,
  starAlpha: number,
  nightGlow: number,
): SkyKeyframe {
  return {
    hour,
    zenith: new THREE.Color(zenith),
    mid: new THREE.Color(mid),
    horizon: new THREE.Color(horizon),
    glow: new THREE.Color(glow),
    fog: new THREE.Color(fog),
    hemiSky: new THREE.Color(hemiSky),
    hemiGround: new THREE.Color(hemiGround),
    hemiInt,
    ambInt,
    keyColor: new THREE.Color(keyColor),
    keyInt,
    fillColor: new THREE.Color(fillColor),
    fillInt,
    waterDeep: new THREE.Color(waterDeep),
    waterMid: new THREE.Color(waterMid),
    waterShallow: new THREE.Color(waterShallow),
    waterReflect: new THREE.Color(waterReflect),
    cloudColor: new THREE.Color(cloudColor),
    starAlpha,
    nightGlow,
  };
}

// Smooth 24-hour IST keyframes (Night -> Dawn -> Sunrise -> Tropical Day -> Sunset -> Dusk -> Night)
const KEYFRAMES: ReadonlyArray<SkyKeyframe> = [
  kf(0.0, '#0a132c', '#152852', '#1d325c', '#486094', '#1d325c', '#6d91d4', '#27344f', 1.28, 0.44, '#c4daff', 1.65, '#8cb0eb', 1.05, '#092442', '#11446c', '#21798f', '#30528f', '#25365e', 1.0, 1.0),
  kf(5.0, '#0c1633', '#192d59', '#253b6b', '#50679c', '#233864', '#7093d6', '#293754', 1.25, 0.44, '#c4daff', 1.5, '#8cb0eb', 1.0, '#0a2747', '#134a73', '#247f94', '#335794', '#2d406b', 0.9, 1.0),
  kf(5.75, '#1d2b5e', '#584b7a', '#cf7874', '#ffaa72', '#8f6277', '#a696c9', '#4c3e59', 1.35, 0.48, '#ffb27d', 1.75, '#9cb0e6', 0.95, '#14375c', '#265c7e', '#3c8e99', '#c97e75', '#966d85', 0.35, 0.68),
  kf(6.45, '#2b5ca6', '#7292c9', '#ffad78', '#ffd891', '#d8a48c', '#f5ccb0', '#695559', 1.48, 0.52, '#ffd08a', 2.25, '#a8c6f0', 0.95, '#124c78', '#257c9e', '#48bab0', '#ffbe8a', '#f7cfbd', 0.05, 0.25),
  kf(8.0, '#2a73c4', '#5fa4df', '#b4e1f7', '#fff0c4', '#9fd2ed', '#b8e0ff', '#576b64', 1.45, 0.5, '#fff3d4', 2.55, '#9bc9f2', 0.95, '#0e5887', '#1f8bb0', '#48d4c7', '#9dd8f7', '#f5f8ff', 0.0, 0.04),
  kf(12.5, '#1f6ec2', '#529fe0', '#a9def7', '#fff5d9', '#99d1ef', '#cdeaff', '#5c7061', 1.5, 0.52, '#fff7e0', 2.75, '#a8d5f7', 0.95, '#0b5c8e', '#1a95ba', '#49e0d2', '#a8e3ff', '#ffffff', 0.0, 0.0),
  kf(16.25, '#2666b5', '#5d97d1', '#b6dbf0', '#ffe8b5', '#a3cce6', '#c9e0f5', '#5c665d', 1.45, 0.5, '#ffebbd', 2.45, '#9fc7eb', 0.95, '#0e5685', '#1d8aad', '#46cfc2', '#add9f2', '#f7f5f0', 0.0, 0.06),
  kf(17.5, '#1e3c78', '#7d567c', '#f5925d', '#ffca7a', '#bf786b', '#f2b591', '#54424d', 1.42, 0.48, '#ffb06b', 2.15, '#98addb', 0.92, '#133e69', '#25678a', '#439c9e', '#eb966e', '#f2b09b', 0.12, 0.42),
  kf(18.25, '#162452', '#583f6e', '#d16b68', '#ff986b', '#704966', '#9a84b8', '#3c3147', 1.32, 0.46, '#ff986b', 1.55, '#899fd4', 0.92, '#0f2d52', '#1b4f75', '#31808e', '#a85f66', '#6b4f6e', 0.55, 0.85),
  kf(19.0, '#0a132c', '#152852', '#1d325c', '#486094', '#1d325c', '#6d91d4', '#27344f', 1.28, 0.44, '#c4daff', 1.65, '#8cb0eb', 1.05, '#092442', '#11446c', '#21798f', '#30528f', '#25365e', 1.0, 1.0),
  kf(24.0, '#0a132c', '#152852', '#1d325c', '#486094', '#1d325c', '#6d91d4', '#27344f', 1.28, 0.44, '#c4daff', 1.65, '#8cb0eb', 1.05, '#092442', '#11446c', '#21798f', '#30528f', '#25365e', 1.0, 1.0),
];

export const skyCycleState = {
  istHour: 0,
  sunDir: new THREE.Vector3(1, -0.5, 0).normalize(),
  moonDir: new THREE.Vector3(24, 17, -46).normalize(),
  keyLightDir: new THREE.Vector3(24, 17, -46).normalize(),
  sunOpacity: 0,
  moonOpacity: 1,
  starAlpha: 1,
  nightGlow: 1,

  zenith: new THREE.Color('#0a132c'),
  mid: new THREE.Color('#152852'),
  horizon: new THREE.Color('#1d325c'),
  glow: new THREE.Color('#486094'),
  fog: new THREE.Color('#1d325c'),
  hemiSky: new THREE.Color('#6d91d4'),
  hemiGround: new THREE.Color('#27344f'),
  hemiInt: 1.28,
  ambInt: 0.44,
  keyColor: new THREE.Color('#c4daff'),
  keyInt: 1.65,
  fillColor: new THREE.Color('#8cb0eb'),
  fillInt: 1.05,
  waterDeep: new THREE.Color('#092442'),
  waterMid: new THREE.Color('#11446c'),
  waterShallow: new THREE.Color('#21798f'),
  waterReflect: new THREE.Color('#30528f'),
  cloudColor: new THREE.Color('#25365e'),
};

function smoothCos(t: number): number {
  return 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));
}

/**
 * Updates `skyCycleState` continuously for a given fractional IST hour (0..24) with zero allocations.
 */
export function updateSkyCycle(istHour: number): void {
  const h = ((istHour % 24) + 24) % 24;
  skyCycleState.istHour = h;

  // 1. Find surrounding keyframes
  let a = KEYFRAMES[0];
  let b = KEYFRAMES[KEYFRAMES.length - 1];
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (h >= KEYFRAMES[i].hour && h <= KEYFRAMES[i + 1].hour) {
      a = KEYFRAMES[i];
      b = KEYFRAMES[i + 1];
      break;
    }
  }
  const span = Math.max(1e-4, b.hour - a.hour);
  const t = smoothCos((h - a.hour) / span);

  skyCycleState.zenith.copy(a.zenith).lerp(b.zenith, t);
  skyCycleState.mid.copy(a.mid).lerp(b.mid, t);
  skyCycleState.horizon.copy(a.horizon).lerp(b.horizon, t);
  skyCycleState.glow.copy(a.glow).lerp(b.glow, t);
  skyCycleState.fog.copy(a.fog).lerp(b.fog, t);
  skyCycleState.hemiSky.copy(a.hemiSky).lerp(b.hemiSky, t);
  skyCycleState.hemiGround.copy(a.hemiGround).lerp(b.hemiGround, t);
  skyCycleState.keyColor.copy(a.keyColor).lerp(b.keyColor, t);
  skyCycleState.fillColor.copy(a.fillColor).lerp(b.fillColor, t);
  skyCycleState.waterDeep.copy(a.waterDeep).lerp(b.waterDeep, t);
  skyCycleState.waterMid.copy(a.waterMid).lerp(b.waterMid, t);
  skyCycleState.waterShallow.copy(a.waterShallow).lerp(b.waterShallow, t);
  skyCycleState.waterReflect.copy(a.waterReflect).lerp(b.waterReflect, t);
  skyCycleState.cloudColor.copy(a.cloudColor).lerp(b.cloudColor, t);

  skyCycleState.hemiInt = a.hemiInt + (b.hemiInt - a.hemiInt) * t;
  skyCycleState.ambInt = a.ambInt + (b.ambInt - a.ambInt) * t;
  skyCycleState.keyInt = a.keyInt + (b.keyInt - a.keyInt) * t;
  skyCycleState.fillInt = a.fillInt + (b.fillInt - a.fillInt) * t;
  skyCycleState.starAlpha = a.starAlpha + (b.starAlpha - a.starAlpha) * t;
  skyCycleState.nightGlow = a.nightGlow + (b.nightGlow - a.nightGlow) * t;

  // 2. Compute smooth Sun arc (rises East at ~05:45, arches South-North sky, sets West at ~18:15)
  const sunProgress = (h - 5.75) / (18.25 - 5.75); // 0 at sunrise -> 1 at sunset
  const sunAngle = sunProgress * Math.PI;
  const sunElev = Math.sin(sunAngle) * 0.92;
  const sunHoriz = Math.cos(sunAngle); // +1 East -> -1 West
  // Place solar path slightly North-East -> North-West so it illuminates & frames majestically behind Clock Tower!
  skyCycleState.sunDir.set(sunHoriz * 0.85, sunElev, -0.52).normalize();
  skyCycleState.sunOpacity = THREE.MathUtils.clamp((sunElev + 0.08) / 0.22, 0, 1);

  // 3. Compute smooth Moon arc (rises East at ~18:00, peaks in romantic NE sky around midnight, sets West at ~06:30)
  const nightHour = h >= 18.0 ? h - 18.0 : h + 6.0; // 0 at 18:00 -> 12 at 06:00
  const moonAngle = (nightHour / 12.5) * Math.PI;
  const moonElev = Math.sin(moonAngle) * 0.56;
  const moonHoriz = Math.cos(moonAngle); // +1 East -> -1 West
  // Keep moon gracefully visible in the -Z (North) sky hemisphere behind Clock Tower
  skyCycleState.moonDir.set(moonHoriz * 0.72 + 0.12, moonElev, -0.82).normalize();
  skyCycleState.moonOpacity = THREE.MathUtils.clamp((moonElev + 0.06) / 0.18, 0, 1);

  // 4. Key directional shadow source smoothly follows Sun during daytime and Moon at night
  if (skyCycleState.sunDir.y > 0.05) {
    skyCycleState.keyLightDir.copy(skyCycleState.sunDir);
  } else {
    skyCycleState.keyLightDir.copy(skyCycleState.moonDir);
  }
  // Ensure directional shadow camera never goes below minimal grazing angle
  if (skyCycleState.keyLightDir.y < 0.16) {
    skyCycleState.keyLightDir.y = 0.16;
    skyCycleState.keyLightDir.normalize();
  }
}
