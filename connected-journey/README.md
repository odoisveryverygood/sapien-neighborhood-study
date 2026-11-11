# People, choices and the changed offer

An illustrative film connects one car-choice journey to contrasting responses and a paired scenario comparison. It is not a Sapien study or a live simulation.

Local player: http://127.0.0.1:5201/

Run `node server.mjs` from this folder, or `node connected-journey/server.mjs` from the repository root. The server uses Node's standard library and binds only to localhost. No external services are required.

## The story

The first 34 seconds retain the parent’s history, two schoolbags, lease ending in five months, $450 monthly limit, alternatives, visible Standard-key choice and later home routine.

The continuation introduces a photographer who chooses Roomier and an owner who collects an existing key while both new-lease keys remain. A visibly reversed key action returns the parent to the pre-choice moment, then the offer changes. The rewind is an authored visual device, not observed behavior. Roomier changes from $540 to $440/month; Standard stays $425. The same three authored profiles face the two versions:

| Sample profile | A: original offer | B: lower Roomier payment |
| --- | --- | --- |
| P01: parent, $450 limit | Standard | Roomier |
| P02: photographer, $600 limit | Roomier | Roomier |
| P03: paid-off current car | Keep current car | Keep current car |

The ending distinguishes movement between models from another person taking a new lease. Roomier gains one selection in these authored examples, but two people choose either new lease in both versions. These are derived counts from six sample records, not estimates or measured findings.

## Review controls and files

Play/pause, seek and restart control the film. “Open film” opens the actual MP4 in the browser’s native player. This replaces the fullscreen control that did not expand in the embedded browser. “Compare offers” starts the changed-condition section. “Study records” pauses playback and reveals the scenario definitions and exact paired sample records. It opens the relevant profile for the current shot. The comparison itself runs on an aligned local decision clock; no branching navigation is needed.

- `public/media/character-performance.mp4`: verified 74-second master.
- `public/records.json`: three invented profiles and six authored responses, with illustration labels and interpretation limits.
- `public/comparison-summary.json`: counts and changed/unchanged IDs computed from those responses.
- `public/scene-map.json`: exact film ranges and the records they illustrate.
- `evidence/record-audit.json`: paired-record and price-change validation.
- `evidence/actual-browser.mp4` and `evidence/playback.json`: verified actual browser capture and playback measurements.
- `movie-verification.json`: verified encoded frame count, full decode result and hashes.
- `SOURCES.md`: brief mapping, asset provenance and inherited credits.
- `REVIEW.md`: visual limitations and verification status.

## Scope and limits

All profiles, reasons, amounts and outcomes are illustrative. No approved car-study export was supplied. An approved study requires relevant profiles, both scenario definitions, paired actions, explanations and outcomes, plus an appropriate study population and methodology. Three deliberately selected authored examples cannot establish real-market incrementality, a causal effect or population share.

The new vignettes use the retained licensed hand mesh as a visual stand-in, original props and authored movement. They are not three fully cast, independently validated digital humans. The parent remains visibly CG. The original home aftermath includes a 1280 × 720 CG foreground scaled into a 1080p composite with a generated house/car plate. New hand shots are rendered offline in Eevee at 1920 × 1080, then reframed from the same 1690 × 950 crop and scaled into the 1080p film to keep the isolated arm boundary outside the picture. The film does not demonstrate driving, vehicle capacity, a salesperson conversation or later lease renewal. Browser performance measures video playback, not real-time 3D or a Sapien model.

Production recipes remain in the local production workspace and are not included in this review package. They extend the existing Blender/FFmpeg pipeline. HyperFrames usage was unknown because its CLI was unavailable; no framework installation or conversion was attempted. This folder contains the local review player and film. The photographic and filmed-footage tests are separate additions.

## Verified local review

The master passed full decoding: 1920 × 1080, 24 fps, 1,776 encoded frames, 74 seconds. All four source shots and all six record mappings passed the production audit. Film crops and upscaling remain disclosed above.

Actual browser playback reached the end with 0 dropped video frames and 0 waiting events during capture. A further 1,772 video frames decoded during capture; earlier seeks and four preloaded beginning frames are represented in the saved initial counter. The native recording lasted about 74.061 seconds. These are video-playback measurements.

The native WebM and 30 fps, 74.020-second MP4 compatibility capture both passed strict full decoding. Extracted recording frames were inspected for the choice, rewind, comparison and final count. Play/pause, restart after completion, the comparison shortcut, seeks and all three contextual record views were checked. The embedded view did not enlarge through the fullscreen control, so the final player offers a native-film link. On a narrow portrait pane, the landscape film has small labels; the full-size recording is the clearer review artifact.

The public player, record JSON, source notes and verified MP4 capture are packaged for local review. This repository update shares review artifacts; no hosted deployment is included.
