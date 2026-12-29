# Free GLB / GLTF Assets Folder

This folder holds optional free, CC0 / MIT-licensed `.glb` or `.gltf` models exported from Blender or sourced from open libraries (such as Kenney, Poly Pizza CC0, Quaternius, or your own Blender creations).

Phase 1 renders a complete, cohesive low-poly island using procedural geometry so the app runs cleanly offline and on Cloudflare Pages with zero external network dependencies.

To enhance any asset with a Blender `.glb`:

1. Optimize the mesh in Blender (decimate if needed, apply scale/rotation, keep total triangles low for mobile).
2. Export as `.glb` (glTF Binary) into this directory, e.g. `public/models/clock-tower.glb`.
3. Render it using `LazyGLBModel` from `src/systems/assetLoader.tsx`, passing the existing procedural component as `fallback`. If loading fails or the file is absent, the procedural fallback renders automatically with zero crashes.
