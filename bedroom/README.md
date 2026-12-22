# West bedroom study

Open `/bedroom` on this branch. Run `npm ci` and `npm run dev` to serve the study at http://127.0.0.1:4198/bedroom. The main house and Wall Lab retain their own renderer. Spark and its separate Three.js version load on the bedroom page alone. The walkthrough and material lab do not load the experimental splats.

- **Walk room** opens a local reconstruction with 1,614,186 synthetic splats from 28 views of the editable house. Use WASD to walk, drag to look, scroll to zoom and press Q or E to turn freely. Switch between **Bed view** and **Dresser view** or select **Turn** for a slow panorama. On narrow screens, hold the up or down arrows to walk. **Editable house** opens the live room with working reflections, furniture controls and changing light.
- **Photo** shows the furnished reference from the original camera.
- **3D mesh** shows two textured surfaces projected from the source image and a second generated view with the bed removed. Switch the bed off to reveal the empty room.
- **Splats** uses Spark 2 to draw 873,980 synthetic Gaussians from the same projected surfaces. The furniture is part of the cloud.
- **Depth** shows the camera distance to the mesh. The brightest areas are closest.

In the single-view modes, drag horizontally to shift the camera. Drag up or scroll to approach. Use WASD or the arrows to move, Q/E to turn, R to reset and Escape to stop. Glide moves the camera automatically. Switch between the mesh and splats from the same viewpoint.

## What this demonstrates

The full-room cloud is a static capture. Objects and shadows are baked in, the mirror is covered and fine details can look soft or have gaps at grazing angles. The editable room uses textile detail sampled from the concept image on a fitted 3D bed and rug. The point cloud and the editable scene are separate representations.

The other four modes show a single-view approximation. Both source images share the same camera. A local [Depth Anything V2 Small model](https://huggingface.co/onnx-community/depth-anything-v2-small) estimates relative depth. A hand-traced furniture outline, floor plane and constraints on the pendant cords help maintain plausible shapes during small camera movements. The wall texture, reflections, sunlight and bed glow come from the original images. Lighting is fixed. Object backs, exact depths, unseen surfaces and room dimensions are unknown. The camera range is limited on purpose. Look for slight stretching along windows, fabric edges and lamp cords when moving.

[Image Blaster](https://github.com/neilsonnn/image-blaster/tree/4acb43ba126a12358f71838d1b1a05e856b10eaf) supplied the project staging tool, asset layout and original viewer used for verification. This experiment replaces hosted world and object generation with local depth projection and writes a degree-zero [SPZ v2](https://github.com/nianticlabs/spz) plus a small collision mesh. The collision mesh approximates the floor, walls and bed for Image Blaster. The single-view comparison modes bound the camera. Walk room uses the house movement grid. No API keys, hosted generation or audio are needed.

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

## Rebuild the local room capture

The capture scripts render directly from the house on this branch. They require Node, Chromium through Playwright Core, Python 3 with NumPy, SciPy and Pillow, and extra disk space for the frames. Start the development server using `npm run dev`. In a second terminal at the repository root, run the following. The capture entry is generated in the local build directory only.

```sh
node bedroom/capture/capture-build.mjs
node bedroom/capture/capture.cjs dist/capture
node bedroom/capture/validate-rgbd.mjs dist/capture
python3 bedroom/capture/fuse.py dist/capture dist/west-room.spz
```

Install Playwright Core separately or set `PLAYWRIGHT_PATH` to your local Playwright Core module. The capture uses the Chrome channel. Each frame has a 1280 × 720 JPEG, 32-bit single-channel linear EXR with Y scanlines from the top, and a matching pinhole camera in frames.json. Depth is measured in metres along the camera axis. The poses are in the Three.js right-up-back convention. The mirror is covered and the fan and doors are held still for the capture. The validator decodes every frame and checks the depth across neighbouring views.

The local fusion script unprojects pixels using camera intrinsics and pose, filters redundant samples in a 12 mm grid, then writes SPZ 2 with degree-zero colour. To replace the study with another run, copy the resulting SPZ to public/bedroom/west-room.spz and dist/capture/walk.json to bedroom/walk.json, update the displayed count, and rebuild. The movement mask is sampled from the house collision tests and bounded to the suite. Captures are independent of uploads and run without API credentials.

The [Atlas camera format](https://docs.atlas.worldlabs.ai/cameras-and-posed-images) and [posed-image conversion](https://docs.atlas.worldlabs.ai/posed-images-to-splats) describe a possible future hosted test. The local filenames in frames.json would first need to be mapped to uploaded image and depth assets with their original camera pairs. No hosted task or upload is part of these scripts.
