# Sources and illustration boundaries

## Brief mapping

The supplied `Sapien_Understanding_World_Models.pdf` is the conceptual brief. It is not an approved record of a car study.

- Page 2: define a business decision; represent relevant histories, constraints and options, including continuing as before; follow and compare actions and recorded explanations.
- Page 4: the conceptual parent/car journey establishes history, alternatives, a visible choice and later actions. The film’s first journey follows that structure, using authored amounts and staging.
- Page 5: distinguish who changes their choice from who would choose an offer anyway, including movement between models rather than additional demand. This is the research question behind the new comparison.
- Page 7: move between individuals and broader patterns; make the changed condition visible; retain comparable context and unchanged responses.
- Page 8: early examples may be illustrative. Actual findings require approved profiles, scenario definitions, actions, explanations and results. Visual staging must not be represented as a live graphical Sapien engine or access to real people’s thoughts.

No private PDF is included in the public player. No actual car-study records were supplied. The supplied PDF remains a local brief, separate from the distributable film.

## Authored data and claim limits

`public/records.json` is the sole response source for this addition. It explicitly marks the three profiles and all six responses illustrative. The photographer, paid-off owner, their reasons, price intervention and choices are invented. The parent’s $450 limit and $425/$540 alternatives were authored in the earlier sequence; the $440 scenario and changed choice are new authored examples.

The two scenarios differ only in Roomier’s monthly payment by authorship. No real financing agreement, estimated utility model or actual intervention was run. Reusing an unchanged physical action across the two versions represents the two authored records, not independent model telemetry. The key-action rewind is a visibly labeled editing device that returns to the pre-choice moment; nobody is claimed to move backward in a study.

The paired counts in `public/comparison-summary.json` are computed by `work/research-comparison/audit.mjs`. Roomier changes from one selection to two; people choosing either offered new lease remain two. The set of three deliberately chosen profiles is not a representative population. “New lease” means a new contract for an offered model, not an incremental category customer or a real-market sale.

`public/scene-map.json` maps the film’s ranges to exact record IDs. Recorded explanations from a genuine study must replace the authored explanations before presenting any actual finding.

## Production and new assets

Four hand shots use the retained original CC0 Vitruvian/CharMorph hand topology and rig. The same base hand geometry is used as a stand-in for the illustrative profiles; no new full-character casting is asserted. They use authored reaches, grasps and lifts, not model action traces or new mocap. The matched parent cameras share one configuration; both responses begin in the same pose before reaching toward their selected keys.

Camera-case geometry, lenses, the third existing-car key, cards and new text are original authored props. The existing vehicle image is sampled directly by Blender UVs, retaining its appearance. No new image or video generation was used for this addition. The new shots use Eevee at 1920 × 1080 and 24 fps. Film views share a 1690 × 950 crop, scaled into 1920 × 1080, to remove the isolated upper-arm boundary. This is reframing, not repaired anatomy. The earlier generated home/car background and 720p CG foreground remain as documented in the preceding deliverable.

The browser is a local video player with optional record inspection. It is not real-time 3D or a live simulation. Added key and room sounds are original procedural foley, not recorded evidence. Source inputs, per-shot frame hashes and final movie hashes are retained in the review folder.


## Inherited asset credits



## Character

VitruvianGodot, pinned revision
`8b643c3e72f39cb2f775ddeeac1612f70a9e1606`:
https://github.com/ibrews/VitruvianGodot

Source notice:
https://github.com/ibrews/VitruvianGodot/blob/8b643c3e72f39cb2f775ddeeac1612f70a9e1606/NOTICE.md

The notice supplies the Vitruvian/CharMorph character output data as CC0 1.0.
Credits include Sean Buckley, Olaf Delgado-Friedrichs, SirMaxim, Upliner,
Mindfront and J Hill. This adaptation uses head/body meshes, clothing, textures
and hair guides. No third-party source scripts, shaders or Mixamo clips are
executed, included in the public player or used in the rendered motion.

Changes include eye materials and gaze limits, original eyebrow and eyelash
fibers bound to the facial shapes, a fitted cloth simulation, continuous collar
skin, physical nail surfaces, and authored hand contact and release.

## Movement reference

CMU Graphics Lab Motion Capture Database:
https://mocap.cs.cmu.edu/

Subject 22, trial 18; original source data:
https://mocap.cs.cmu.edu/subjects/22/22.asf
https://mocap.cs.cmu.edu/subjects/22/22_18.amc

The database states that its data is free for all uses, including commercial
products, but the raw data may not be resold, including after conversion. This
review package includes rendered use only; it does not distribute motion data.

The data used in this project was obtained from mocap.cs.cmu.edu. The database
was created with funding from NSF EIA-0196217.

Only lower-back, upper-back and thorax angles contribute a retimed, attenuated
layer (16 percent amplitude, mean removed). Hands, finger contact, gaze,
expression and the paper gesture are authored. This is not a complete captured
performance, and the motion source does not establish the character's motives.

## Room, props, sound and render

Room and props are authored in the existing Blender scene. Environment lighting
uses the Venice Sunset 1K HDR from Poly Haven (CC0), obtained from the Three.js
example mirror: https://polyhaven.com/a/venice_sunset
License: https://polyhaven.com/license
Mirror: https://github.com/mrdoob/three.js/blob/dev/examples/textures/equirectangular/venice_sunset_1k.hdr
 Audio is original
procedural room tone and paper foley; there is no recorded voice or licensed
music. Hair response is an authored spring deformation, not full hair physics.
The cotton shirt uses a baked 276-frame cloth solve, including a 36-frame
pre-roll; the final ten seconds use scene frames 37 through 276.

Blender Cycles generates the movie. The browser is a simple video player;
playback tests do not establish real-time 3D performance. Rendered footage and
review notes are the intended sharing assets. This package does not include
raw character meshes, the Blender project or raw CMU data.

The final hand release uses an additional authored wrist turn and finger curl.
The affected lower half of frames 169–216 was physically re-rendered and
composited over the unchanged baseline outside that region. The visible skin uses a separate hand-animation rig. The garment and collision
body retain their original rig and validated motion, preserving the cloth bake.
The rendered region includes the hand shadows and reflections.

## Render correction

Native close-up review found raised-looking print. The final close-up render recipe lowers the ink meshes to within 50 micrometres of the paper and disables their cast shadows. Opening frames 60–239 use that correction; the unchanged wide shot uses the original pass. `render-manifest.json` records both recipe hashes and the common source scene. The camera and final ink correction are applied by `work/circumstances-opening/render.py`; opening the base asset scene alone is not the final render setup.
