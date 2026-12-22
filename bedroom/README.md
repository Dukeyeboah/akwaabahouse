# West bedroom study

Open `/bedroom` on this branch. Run `npm ci` and `npm run dev` to serve the study at http://127.0.0.1:4198/bedroom. The main house and Wall Lab retain their own renderer. Spark and its separate Three.js version load on the bedroom page alone. The point data and Spark module are fetched only when you choose Splats.

- **Photo** shows the furnished reference from the original camera.
- **3D mesh** shows two textured surfaces projected from the source image and a second generated view with the bed removed. Switch the bed off to reveal the empty room.
- **Splats** uses Spark 2 to draw 873,980 synthetic Gaussians from the same projected surfaces. The furniture is part of the cloud.
- **Depth** shows the camera distance to the mesh. The brightest areas are closest.

Drag horizontally to shift the camera. Drag up or scroll to approach. Use WASD or the arrows to move, Q/E to turn, R to reset and Escape to stop. Glide moves the camera automatically. Switch between the mesh and splats from the same viewpoint.

## What this demonstrates

This is a single-view approximation. Both source images share the same camera. A local [Depth Anything V2 Small model](https://huggingface.co/onnx-community/depth-anything-v2-small) estimates relative depth. A hand-traced furniture outline, floor plane and constraints on the pendant cords help maintain plausible shapes during small camera movements. The wall texture, reflections, sunlight and bed glow come from the original images. Lighting is fixed. Object backs, exact depths, unseen surfaces and room dimensions are unknown. The camera range is limited on purpose. Look for slight stretching along windows, fabric edges and lamp cords when moving.

[Image Blaster](https://github.com/neilsonnn/image-blaster/tree/4acb43ba126a12358f71838d1b1a05e856b10eaf) supplied the project staging tool, asset layout and original viewer used for verification. This experiment replaces hosted world and object generation with local depth projection and writes a degree-zero [SPZ v2](https://github.com/nianticlabs/spz) plus a small collision mesh. The collision mesh approximates the floor, walls and bed for Image Blaster. The comparison viewer bounds the camera instead. No API keys, hosted generation or audio are needed.

## Reproduce or export

Run these commands at the repository root, using a new export folder each time.

```sh
npm run build
node bedroom/portable.mjs dist/Bedroom-offline.html
node bedroom/export.mjs dist/study
```

The HTML is a self-contained WebGL 2 viewer. The export includes both source PNGs and a ready-to-use `worlds/akwaaba-bedroom` directory for Image Blaster. Copy that directory into the upstream viewer's `worlds` folder before building it. The upstream camera has a wider lens, so it can see past the image. The standalone viewer frames the scene more tightly.

To regenerate the local meshes and point cloud, use Python with NumPy, Pillow, SciPy and onnxruntime. Download the float32 [ONNX model](https://huggingface.co/onnx-community/depth-anything-v2-small/blob/main/onnx/model.onnx) separately and supply its local path. The model is used only for rebuilding assets.

```sh
python3 bedroom/reconstruct.py dist/study dist/rebuilt --model /path/to/model.onnx
```

`west.glb` is the visible two-layer model with its textures embedded. `0-world.glb` is the simple collision proxy. `0-world-full_res.spz` contains the complete synthetic cloud. `0-world.json` is the upstream world manifest.
