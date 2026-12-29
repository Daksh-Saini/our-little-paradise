import * as THREE from 'three';

/** Deterministic PRNG (Mulberry32) so procedural geometry never shifts between reloads. */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a soft radial glow texture on an offscreen canvas (100% free, zero network fetches).
 * Used for warm streetlight halos, moon corona, fireflies, and fairy lights.
 */
export function createRadialGlowTexture(
  innerColor = 'rgba(255, 224, 150, 1)',
  midColor = 'rgba(255, 178, 86, 0.35)',
  outerColor = 'rgba(255, 140, 50, 0)',
  size = 128,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const half = size * 0.5;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.32, midColor);
    grad.addColorStop(1, outerColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Draws an illuminated vintage romantic clock face onto a CanvasTexture with Roman markers
 * and warm parchment glow.
 */
export function createClockFaceTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const c = size * 0.5;
  const r = size * 0.46;

  // Warm parchment dial gradient
  const grad = ctx.createRadialGradient(c, c, r * 0.1, c, c, r);
  grad.addColorStop(0, '#fffaf0');
  grad.addColorStop(0.75, '#ffeec4');
  grad.addColorStop(1, '#e6be77');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(c, c, r, 0, Math.PI * 2);
  ctx.fill();

  // Outer ornamental brass rim
  ctx.strokeStyle = '#5c3c2e';
  ctx.lineWidth = size * 0.04;
  ctx.beginPath();
  ctx.arc(c, c, r * 0.96, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#8b683b';
  ctx.lineWidth = size * 0.012;
  ctx.beginPath();
  ctx.arc(c, c, r * 0.85, 0, Math.PI * 2);
  ctx.stroke();

  // 12 hour markers
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#252130';
  ctx.font = `600 ${Math.round(size * 0.095)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const tx = c + Math.cos(a) * r * 0.72;
    const ty = c + Math.sin(a) * r * 0.72;
    ctx.fillText(numerals[i], tx, ty);

    // Minute tick
    const mx1 = c + Math.cos(a) * r * 0.86;
    const my1 = c + Math.sin(a) * r * 0.86;
    const mx2 = c + Math.cos(a) * r * 0.92;
    const my2 = c + Math.sin(a) * r * 0.92;
    ctx.strokeStyle = '#252130';
    ctx.lineWidth = size * 0.015;
    ctx.beginPath();
    ctx.moveTo(mx1, my1);
    ctx.lineTo(mx2, my2);
    ctx.stroke();
  }

  // Subtle decorative center rosette
  ctx.fillStyle = '#5c3c2e';
  ctx.beginPath();
  ctx.arc(c, c, r * 0.055, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Facets and subtly jitters a rock geometry for crisp low-poly cliffs and boulders.
 */
export function buildLowPolyRockGeometry(radius = 1, detail = 1, seed = 7): THREE.BufferGeometry {
  const rng = createRng(seed);
  const raw = new THREE.IcosahedronGeometry(radius, detail);
  const pos = raw.attributes.position as THREE.BufferAttribute;

  // Jitter vertices consistently by position hash so cracks don't tear open before flat shading
  const cache = new Map<string, [number, number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${Math.round(x * 100)},${Math.round(y * 100)},${Math.round(z * 100)}`;
    let displaced = cache.get(key);
    if (!displaced) {
      const s = 0.82 + rng() * 0.34;
      const flatBottom = y < -0.3 * radius ? 0.65 : 1.0;
      displaced = [x * s, y * s * flatBottom, z * s];
      cache.set(key, displaced);
    }
    pos.setXYZ(i, displaced[0], displaced[1], displaced[2]);
  }
  const nonIndexed = raw.toNonIndexed();
  raw.dispose();
  nonIndexed.computeVertexNormals();
  return nonIndexed;
}

/**
 * Builds a single droopy low-poly curved palm frond geometry radiating along +Z.
 */
export function buildPalmFrondGeometry(): THREE.BufferGeometry {
  const length = 3.25;
  const segments = 6;
  const positions: number[] = [];

  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const z0 = t0 * length;
    const z1 = t1 * length;
    const y0 = Math.sin(t0 * Math.PI * 0.78) * 0.72 - t0 * t0 * 1.12;
    const y1 = Math.sin(t1 * Math.PI * 0.78) * 0.72 - t1 * t1 * 1.12;
    const w0 = Math.sin(Math.pow(t0, 0.7) * Math.PI) * 0.68;
    const w1 = Math.sin(Math.pow(t1, 0.7) * Math.PI) * 0.68;
    const droop0 = w0 * 0.28;
    const droop1 = w1 * 0.28;

    // Left blade facet (slight V-fold for stylised crispness)
    positions.push(
      0, y0 + 0.04, z0,
      -w0, y0 - droop0, z0,
      0, y1 + 0.04, z1,

      -w0, y0 - droop0, z0,
      -w1, y1 - droop1, z1,
      0, y1 + 0.04, z1,
    );
    // Right blade facet
    positions.push(
      0, y0 + 0.04, z0,
      0, y1 + 0.04, z1,
      w0, y0 - droop0, z0,

      w0, y0 - droop0, z0,
      0, y1 + 0.04, z1,
      w1, y1 - droop1, z1,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}
