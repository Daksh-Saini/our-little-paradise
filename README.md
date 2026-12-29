# Our Little Paradise — 3D Interactive Web Experience (Phase 1)

An original, romantic, stylised low-poly tropical island at night built with **100% free & open-source tools**: React, Vite, TypeScript, Three.js, React Three Fiber, and `@react-three/drei`. No paid APIs, subscriptions, or AI runtime dependencies.

## Features (Phase 1)
- **Sculpted Low-Poly Island & Lantern Islet**: Analytical heightmap terrain with sandy beaches, lush rolling green hills, elevated stone cobblestone Central Plaza, rocky lighthouse cliff, and shallow lagoon inlet.
- **Animated Ocean Shader**: Custom GLSL low-poly ocean with gentle overlapping swells, moonlight specular glints, turquoise shallow water glow, and animated shoreline foam rings synced to the exact island heightmap.
- **Hero Landmarks & Structures**:
  - Central **Clock Tower** with 4 real-time ticking clock faces, warm lantern belfry, swinging bell, and spire beacon.
  - **East Arched Wooden Bridge** spanning the lagoon to **Lantern Islet** and its **Starlight Gazebo**.
  - **South Wooden Pier & T-Dock** with glowing lantern bollards, crates, rope, and a bobbing moored wooden rowboat.
  - **Cozy Beach Café**, **Fisherman's Cottage**, **Blossom Cottage**, **Market Stall**, **Lighthouse Lookout** with sweeping light beam, and **Beach Campfire Cove**.
- **Atmosphere & Lighting**: Custom twilight sky dome, twinkling starfield, cratered glowing moon & corona, drifting low-poly clouds, occasional shooting stars, golden fireflies, floating water lanterns, fairy string lights, and warm streetlight halos (budgeted dynamic lights for smooth mobile FPS).
- **Third-Person Player & Camera**:
  - Stylised low-poly traveler with backpack lantern and fluttering scarf.
  - Smooth idle, walking, running, and hopping animations + footstep dust puffs.
  - Smooth obstacle collision sliding (buildings, tower, pillars, trees, rocks, lamps, benches, bridge/pier railings, shoreline).
  - Desktop (`WASD`/Arrows, `Shift` run, `Space` hop, drag to orbit, scroll zoom, `Q`/`E` orbit, `R` reset) and **Mobile touch controls** (virtual joystick with outer-ring sprint, run toggle, hop button, touch look & pinch zoom).
- **Optional Free Ambience**: Toggle gentle procedural ocean surf & crickets (Web Audio API, zero external files).

## Folder Structure
- `src/config/` — Palette, lighting/physics constants, and `worldLayout.ts` (single source of truth).
- `src/systems/` — Analytical island terrain math, collision resolver, procedural geometry/textures, lazy GLB/GLTF loader wrapper, and Web Audio ambience.
- `src/world/` — `IslandScene`, `SkyDome`, `Ocean`, `Terrain`, `Atmosphere`, `structures/`, and `foliage/`.
- `src/player/` — Third-person controller (`Player.tsx`) and animated character (`PlayerModel.tsx`).
- `src/camera/` — Orbit/follow/overview camera rig (`FollowCamera.tsx`).
- `src/ui/` — Loading screen, glass HUD, mobile controls, error boundary, and mutable input store.
- `public/models/` — Drop optional CC0/Blender `.glb` models here and swap via `LazyGLBModel`.

## Local Development
```bash
npm install
npm run dev
```

## Build & Free Hosting (Cloudflare Pages)
```bash
npm run build
```
Deploy the generated `dist/` folder directly to **Cloudflare Pages** (Build command: `npm run build`, Output directory: `dist`).
