# Akwaaba House

[Walk through the house](https://akwaabahouse.vercel.app/) · [Open the Wall Lab](https://akwaabahouse.vercel.app/lab) · [Browse the gallery](https://akwaabahouse.vercel.app/gallery)

A walkable, circular earth house and a working lab for comparing wall, timber, glass, bamboo, upholstery and floor finishes. The same material can be tested in the lab and then viewed in the rooms, with the previous camera position preserved.

![Skylight and atrium](public/Previews/atelierNewAtrium.jpg)

## Bedroom branch

Open `/bedroom` for the [West bedroom comparison](bedroom/README.md). Walk the room reconstructed from 28 views and compare it with the original single-camera study. The production links above open the main house.

## Explore

- [West suite](https://akwaabahouse.vercel.app/?suite=west) · [Dresser and wardrobe](https://akwaabahouse.vercel.app/?suite=dressing) · [Bathroom connection](https://akwaabahouse.vercel.app/?suite=bathroom). Walk in either direction through the new door beside the bathroom vanity.
- In the material lab, use the material selector above the name. Compare and save either side. Applying multiple categories updates their respective surfaces in the live house.

- Open `/` for the main walkthrough. Drag to look around, use WASD to move, and Q or E to turn. Select **Wall detail** for a close view of the arch.
- Choose **East bedroom door** or **West bedroom door** and walk forward to open the arched leaf. Click the FPS reading for live geometry statistics. Switch between **Auto** and **Studio** to compare camera-based detail at the same resolution.
- Open `/lab` to compare finishes and save them. **Apply to house** sends the selected side to the walkthrough. Choose **GPU** to time each side separately.
- Open `/gallery` for still views on devices without WebGL 2.

Browser saves stay on that device and site. To move a study, use **Save & load → Export current** and then **Import JSON**. Sample studies and the complete [walkthrough guide](public/Guide.md) are in `public/`.

## Seven ways to draw the same wall

| Lab method | What changes |
| --- | --- |
| Albedo only | Shows the base colour and pattern under the room lighting. |
| PBR normals | A map tilts the lighting on each grain. The actual outline stays smooth. |
| PBR displaced | A height map moves the surface itself. Look at the silhouette along the arch. |
| Hybrid relief | Combines real displacement with small shadows and apparent shifts in depth as the camera moves. |
| Procedural | A formula generates streaks and grain to vary the plaster. |
| SDF | A signed distance field tells the renderer how far a point is from the wall. It steps along the viewing direction to find the surface. |
| Synthetic Gaussian splats | Overlapping soft dots sampled from the model form the image. This mode uses no photographic capture. |

PBR means physically based rendering. Lab SDF and splat previews use Hybrid when applied to the house. The house opens in **4 · Cinematic**. Its [five rendering modes](public/Guide.md#house-rendering-modes) control how the whole scene is drawn. Auto, Studio and Fast separately control rendering cost.

## Run locally

Use Node 22 and npm. Install with `npm ci` and run `npm run dev`. Open [the local preview](http://127.0.0.1:4198). Restart the command after changing source files.

`npm run build` bundles the browser modules into `dist/js` and copies the hosted files into `dist`. Vercel uses the build command, output location and routes in `vercel.json`. No service tokens are needed to run the renderer.

- `src/start.js` starts the house or the lab and defers the second scene until needed.
- `src/house.js` contains the scene, camera controls, editing, surfaces and household simulation.
- `src/view-detail.js` limits distant mesh detail and skips fully hidden geometry during the live view. Run `node --test` to check visibility and detail switching.
- `src/lab.js` contains the wall geometry, shaders, comparison, presets and measurements.
- `src/*-assets.json` lists content-addressed files in `public/assets`.

See [third-party notices](public/Licenses.txt).
