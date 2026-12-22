# Akwaaba House / The open atrium and finish library

Open the [walkthrough](/) in a browser with WebGL 2, the [Wall Lab](/lab) to work on a material, or the [gallery](/gallery) to browse renders. The examples [Side light](/Side-light.json), [Satin and cloud](/Satin-and-cloud.json) and [Coarse lime](/Coarse-lime.json) can be saved and imported through **Save & load**. To bring a setup from the offline edition, export it from that edition and import the JSON here. Browser saves are local to this site.

## Bedrooms and bathrooms

Start in the [west bedroom](/?suite=west) or at the [dresser](/?suite=dressing). Drag to look, turn with Q and E, and walk using WASD. The room menu also includes the east suite, closet views and both bathroom doors. Walk toward the dark timber door on the right of each bathroom vanity to reach the toilet. Walk back the same way.

Choose **Edit** to move a wardrobe, dresser or ottoman. In **Bedroom textiles**, the **Bedroom study** options use local variations sampled from the West bedroom image on the editable bedding and rug. You can still change their colours and switch back to the other fabrics. The mirror reflects the scene in Walk mode when you approach it.

## Other material studies

Use **Material** above the finish name. The eight plaster finishes keep their original rendering options. Other materials offer albedo and normal-mapped PBR, independent tint, roughness, grain and texture transforms. Use **Compare** to edit either side. Each category has a separate pair of working finishes.

| Study | Apply to house changes |
| --- | --- |
| Wood | Timber furniture, shelving and cabinet fronts |
| Glass | Glazed doors, high windows and shower screens |
| Bamboo | Reed supports, ribs and seat frames |
| Furniture | Lounge sofa and bedroom ottomans |
| Floors | Main floor and bathroom floors |

The glass study uses refraction. The walkthrough uses a less expensive tinted approximation. The upholstery samples use generated fibre, loop and hide textures. The fur is a surface treatment. Apply a finish from each category in turn to see the combination in the same live house. Save the house layout in Edit to keep the non-plaster overrides together.

## Try a saved finish

Choose **Save finish**, give the current design a name and select **Save & stay**. In **Compare**, open **Left finish → My finishes** and choose the name. To use a saved design on the right, choose **Edit right → Right finish**. Older named setups appear in both lists too.

Each selection copies one finish, including its surface model, paint, scale, relief, rotation and repeats. You can adjust a copy without altering its saved version. Save again under a distinct name to keep a variation. **Save & load → Load** restores the entire study, including the other side, lighting and viewpoint.

Use **Apply to house** to preview the current edit side immediately. A preview leaves your starred house finish unchanged. Open **Wall detail** in the house room menu to inspect the plaster near an arch. Return to the lab, choose the other side and apply again to compare from the same position. For a ready-made pair, import **Satin-and-cloud.json** through **Save & load → Import JSON**. Save it in this browser to make the active side available in My finishes.

The original five finishes are joined by **Fine skim** for subtle surface variation, **Cloud plaster** for soft patches of colour, and **Rough cast** for prominent grains. Each new texture uses a separate set of colour, normal, height and surface property maps.

## Make a wall study

1. Select a finish at the bottom, or press 1–8. Start with **Floated** and **Hybrid · deep relief**. Use **Side light** to see small ridges and **Overcast** to judge paint colour.
2. Switch between **Room**, **Surface**, **Macro** and **Edge**. Drag to turn, Shift-drag or right-drag to pan, then scroll to zoom. Select the view again to reset the camera.
3. In **Compare**, choose **Edit left** or **Edit right**. The selected side receives finish tiles, method, colour and sliders. Both can be Coarse lime with entirely different settings. **Copy →** or **← Copy** duplicates the edited finish onto the opposite side and selects the copy. Drag the divider to compare under one light and camera. Each side keeps its own eight preset entries. Reset finish affects only the active entry.
4. **Texture transform** rotates colour, relief, roughness and normal detail together. Span sets the base repeat length. Larger X or Y scales enlarge the pattern. Offsets move it by a fraction of a repeat. Horizontal and vertical repeats span 0.25× to 16×. At 2× repeats, the pattern appears twice as often along that axis. Repeat and scale multiply in opposite directions. Reset transform leaves other finish settings intact.
5. **Save image** exports the current canvas as a PNG without interface controls. In comparison it captures both sides.

Grain strength goes to 8×, the nominal relief range to 85 mm and texture span from 0.1 to 15 m. Scale either axis from 0.1× to 8×, rotate ±360° and shift ±2 repeats. Sun direction covers the full circle, elevation runs from −15° to 90° and exposure from 0.1 to 5. Extreme values are for testing. Very steep or tightly repeated relief can alias, overlap or produce gaps. Try 4–10 mm relief and 0.7–1.4 grain as a starting point.

## Save, preview and choose a finish

Open **Save & load**. Each named save is a separate snapshot of the settings for all categories on each side, rendering choices, transforms, lighting, camera and comparison settings.

- **Save & stay** keeps working in the lab. The next lab launch restores the last saved or loaded setup.
- **Save & view house** opens the current finish on its matching surfaces. The house retains its own lighting, tile and individual wall overrides. Compare sends the active edit side. You can check the destination in the save panel. Both sides are preserved. **Return to wall lab** and **Wall lab** both preserve the experiment. Preview another finish to revisit the same room and viewpoint.
- **Set as final house finish** selects what opens in the walkthrough. You can also click the star next to a saved setup. One star is active at a time. Testing another draft leaves the star in place. Clear the star to start the walkthrough with the original finish.
- **Load** restores a saved experiment. **View** opens it in the house without making a duplicate. The down arrow exports that snapshot. **Export current** downloads your work in progress, and **Import JSON** restores a file. Save after import to add it to this browser.
- Saves use browser storage for this site. Keep exported JSON files for your finalists before clearing site data, moving folders or changing browsers. If storage is blocked, saving also downloads a JSON copy.
- The lab and house keep separate settings. Use the house editor to save furniture and layout. The editor's layout file does not include these lab shaders. If you change walls in the editor or reload a layout, reapply your finish through **View**.
- **Close walkthrough** in the lab’s save panel releases the embedded house and its live session. Save any layout edits first. The next preview starts at the atrium.

## What the methods show

| Method | Useful comparison |
|---|---|
| Albedo only | Colour baseline without normal or height relief. |
| PBR · normal maps | Angle-dependent lighting and roughness from scans. |
| PBR · displaced | Vertex displacement changes the actual surface. Compare the arch reveal in Edge view. |
| Hybrid · deep relief | Adds close-range parallax and small-scale shadowing. Parallax fades with distance. Compare with displaced PBR in Surface or Macro. |
| Procedural shader | Layered generated plaster noise and grain. |
| SDF · ray marched | Samples a distance field of the wall including its arch, with a separate lighting approximation. |
| Gaussian splats · synthetic | Blends Gaussian point samples from the model. This is a point-based experiment without reconstruction from photographs. |

SDF and splats preview in the house using hybrid PBR with the selected finish parameters. The lab uses a denser mesh than the walkthrough. Displacement tapers at house seams, and small trim uses mapped detail. The house's five navigation renderer modes remain separate from the seven laboratory methods.

### Why the house looks different

The lab frames one dense wall with a 39° lens and adjustable side light. The walkthrough uses a wider 69–79° walking lens, so the same pores occupy fewer pixels. The roof and partitions shade the walls, and the house renders the rooms, furnishings, vegetation and shadows together. The connected house now uses denser wall geometry and extends the range of Hybrid parallax to about 5 m. The effect fades as you move away. Try the same texture in **Wall detail**, **Lounge** and **Full-height wall** before choosing the final colour.

## Walkthrough

The central octagon is about 115.4 m² within the plaster faces, up from 57.7 m². This doubles the floor area while retaining the outer footprint. The four adjoining rooms have less depth. The table and planter are gone from the lounge and atrium respectively. The sofa and leather seating remain. **Edit → Hide sofa** opens up the lounge further. **Show sofa** restores it. Older layout files carry over furniture offsets relative to the new room layout. Review any custom placements near the moved partitions.

**Edit → House walls** affects the main shell and the exterior plaster of all six bathroom and toilet pods. **Bathroom interiors** controls the inner tiles separately. You can click an individual exterior wall segment in Edit for a local override. A local override takes precedence over a lab preview. Choose **Surface default** for that segment and apply the lab finish again to clear it.

- Drag the view in Walk, Orbit or Cutaway. Walk with WASD, rotate with Q/E and scroll to zoom. Shift-drag or right-drag pans in Orbit. Top uses drag to pan.
- Select **West bedroom door** or **East bedroom door** to face a closed arch. Walk forward with W. The single leaf swings into its bedroom and closes once you’ve cleared the doorway.
- Choosing a menu option returns keyboard control to the view. Escape stops movement and auto-orbit.
- In Edit, drag movable objects. Right-drag or Alt-drag a movable object to rotate it. Q and E rotate the selected object in 15-degree steps. Shift-drag bypasses selection. Click Done to resume normal controls.
- Select Screened windows to inspect the curved clerestory. Glass · closed shows clear panes. Press it to compare with just the insect screens. This is a visual open/closed comparison. Ventilation has not been simulated.

## House rendering modes

Use the renderer menu or press 1–5 with the view focused. The house opens in **4 · Cinematic**. Your Wall Lab finish controls the material on the wall. The renderer determines how the whole scene looks.

| Key | Mode | What changes |
| --- | --- | --- |
| 1 | PBR | Draws the usual 3D meshes with their material maps and base lighting. |
| 2 | SDF geometry | Uses sculpted meshes made from distance fields for selected objects. Most architecture is shared with PBR, so some views look identical. |
| 3 | SDF + lighting | Adds warm accent lights, adjusts daylight and deepens contact shadows. Use this for a neutral comparison before colour grading. |
| 4 | Cinematic | Adds warmth, contrast, highlight glow, brightness adjustment and subtle shading at the edges. It keeps the same surface detail as mode 3. |
| 5 | Scene SDF | Traces a distance field of the scene with a PBR guide for detail. Field only shows the underlying grid, which loses fine plaster, screens and glass. |

Try **Wall detail** with **Studio** and switch between 3 and 4. Hybrid relief is strongest up close and fades between about 1.85 and 4.95 metres in the house. The lab uses a tighter lens, detailed geometry and light across the wall that reveals the grain. The house also has an overhanging roof and a wider camera. Applying a finish while in Scene SDF returns to Cinematic. Progressive path tracing is a separate rendering option.

## Camera detail

**Auto** is the desktop default. It uses the same screen resolution, lighting and edge smoothing as **Studio**. It skips objects outside the camera and objects completely hidden behind a solid wall. It keeps nearby surfaces at full detail, then uses simpler meshes for selected objects beyond about 6 m and 13 m. Zooming in extends these distances. Windows and archways stay open to the view.

Click the **FPS** reading to check the full-detail distance, how many objects were simplified or skipped, and the total triangles and draw calls for the current frame. Compare Auto and Studio from the same spot. Try the Lounge, then try the small Guest WC. A room with little hidden geometry may see only a small change.

**Studio** keeps full geometry for comparison. **Fast** uses Auto’s distance rules at a lower resolution and drops the extra ambient shadow and edge smoothing passes. It is the default on narrow screens. All three load the same house assets. Auto reduces drawing work after loading. Frames that refresh shadows or nearby mirrors use the full scene, as do the separate distance-field, VR and path tracing paths.

## Roof, patios and garden

Open **the walkthrough** and use **Roof & shade** at the upper left. You can also click the three physical buttons on the console beside the north-east atrium wall. Select **Skylight controls** for a close view. On narrow screens the controls collapse after a choice. Expand **Patio canopies** to find the shade buttons.

- **Glass closed** brings the two glazed leaves together. **Open · net** parks them on rails above the solar roof and leaves the insect screen in place. **Night blinds** closes the glass and draws two pleated shades beneath it. Dusk and day lighting remain independent.
- **Look up** frames the skylight from inside. **Solar roof** jumps to a roof orbit. Reopen the panel to try the three positions. The separate Glass button still controls the perimeter windows.
- Click **Kitchen**, **Living room**, **West bedroom** or **East bedroom** to move one patio canopy. **Extend all** and **Retract all** move the four together. The cutaway hides the roof and canopy assemblies.
- In the room menu try **Full-height wall**, **Bath threshold**, **Garden dining**, **Clay oven**, **Grill**, **Garden kitchen**, **Orchard** and **Patio shades**. Facing out from the kitchen, the oven is to your left and the wheeled grill to your right.
- In **Edit**, select **Solar terrace grill** or **Terrace dining table**. Drag it in Top view, then rotate with Q or E. **Save** in Edit stores furniture positions, skylight mode and individual shade positions for the next visit. **Download** makes a portable house layout.
- Use **Wall lab** to return to your comparison. Select the side you want to try before choosing **Save & view house**.

The four interior bedroom partitions follow the pitch of the roof. The exterior screened upper windows and atrium glazing are retained. Plastered reveals and lintels join the bathrooms and toilets to the shell. The new roof and appliance features are design visualizations. Airflow, photovoltaic output, structural loads and appliance operation are outside this model.

## How to read GPU results

**GPU → Measure split** measures one complete frame with both sides. It includes both draw passes and any shadow refresh. The divider changes how many pixels each side shades. **Test left & right separately** fills the same whole canvas with the left design for five seconds, then with the right for five seconds. Each has an additional warmup. The divider is restored automatically. Stop the test to return early. Keep the tab visible. Moving the view or changing the material interrupts the run.

The live GPU number is one recent drawing sample. Use the five-second averages for decisions. A smaller GPU time leaves more room per frame. FPS also depends on the CPU, browser and display. The standalone figure for a side is not its share of the split. Do not add those two times to predict split performance. If the browser does not expose a GPU timer, use the recorded FPS and milliseconds per frame.

### Cloud plaster at 1635 × 1203

This edition was tested in headless Chrome on Apple M2 with Metal. Each method ran separately for five seconds in Room view with Studio detail, Garden sun and the default Cloud plaster recipe.

| Surface model | Average GPU draw time | Displayed FPS |
|---|---:|---:|
| PBR normal maps | 8.9 ms | 60 |
| SDF | 8.8 ms | 60 |
| Hybrid deep relief | 9.2 ms | 60 |

The 0.1 ms difference between SDF and PBR is too small to establish a consistent advantage. Hybrid cost 0.3 ms more than PBR here. In the earlier Hand floated comparison, PBR normals took 7.3 ms, SDF 8.0 ms and Hybrid 8.9 ms. These wall-only timings cannot predict the frame rate for a different camera or the whole house. The walkthrough's **SDF + lighting** menu is separate from the lab surface model.

### Previous Coarse lime comparison at 1635 × 1203

Measured in headless Chrome on Apple M2 with Metal. Each column uses the same unmodified Coarse lime preset, Garden sun and Studio detail. Each method ran alone across the full canvas. Five-second averages are in milliseconds of GPU draw time.

| Method | Room | Edge | Where the quality comes from |
|---|---:|---:|---|
| Albedo only | 8.6 | 6.9 | Colour baseline. No surface depth. |
| PBR normals | 10.7 | 8.4 | Fine grain that reacts to light. Silhouette stays smooth. |
| Displaced PBR | 11.0 | 8.5 | Geometry adds depth, especially along a reveal. |
| Hybrid relief | 11.3 | 10.0 | Parallax and tiny shadows reward a closer look. |
| Procedural | 15.1 | 10.8 | Generated strokes with fewer obvious repeats. Extra noise calculations per pixel. |
| SDF | 10.7 | 9.9 | Rounded ray-marched shapes. Sensitive to pixel count and viewing angle. |
| Synthetic splats | 10.7 | 9.7 | Point blending softens detail. Overlap can become expensive close up. |

Room measured 60 FPS for six methods and 55.2 FPS for procedural. Edge measured 60 FPS for all seven. Tiny differences in one run can be noise. Edge hides the room props, so it can draw faster even with a closer camera. The lab uses a dense wall mesh for the raster methods, including the albedo baseline. The ranking can change with different lighting, tiling, hardware, screen size and the much larger house.

**Where to start.** Try displaced PBR for walking, hybrid for close inspection and normal-mapped PBR if you need extra headroom. A 60 FPS frame lasts 16.7 ms, including work outside the material. In the lab you can switch Studio to Fast to reduce the number of shaded pixels.

### Recreate the comparison

Import **Coarse-lime.json** in **Save & load**. Both sides start with the settings visible in the reference, including 49% coverage, 3.82 grain, 84 mm relief, 97% roughness, 1.77 m span, 175° rotation and 0.90× horizontal scale. The preset uses Edge view, Garden sun and defaults for controls that were out of view. The screenshot's exact camera position was unavailable.

Here the two separate full-screen averages were **8.0 ms for displaced PBR** and **10.7 ms for procedural**. The same pair together in the split averaged **10.2 ms**. This is one example of the two sides sharing the available screen area.

### Memory and site weight

The first visit to the house loads about 41 MiB of scene resources. The lab loads additional scans as you use them. Web assets loaded gives the browser-reported resource size for the lab page. **All loaded maps** estimates memory from the dimensions of cached lab textures including mipmaps. It covers all visited finishes in that session. It excludes geometry, shadow buffers, framebuffers, browser and driver overhead, and the separate house context. Changing repeat counts, rotation, grain or tint reuses the same maps. **Close walkthrough** releases the house session. Reloading the lab clears its in-memory cache.

The lab draws on demand until you move the camera or start a benchmark. The full house draws continuously and performance varies by view. The lab numbers cannot predict walkthrough or VR frame rates. Asset credits are in **Licenses.txt**.
