# World Models film — v5 review draft

Selected November 14, 2026 as the strongest current **review candidate** among the inspected iterations. This is a 39.9-second pre-rendered illustrative film, not a finished brand release, an actual study result or a live Sapien simulation. Character movement remains visibly awkward.

## Watch first

- [Watch/download the selected landscape preview](media/landscape.mp4) (1920×1080, 30 fps, H.264/AAC; 8.6 MB).
- [Local browser player](index.html). From this folder run `python3 -m http.server 5280`, then open http://127.0.0.1:5280/.
- [Review frames](review-frames.jpg), [known limitations](REVIEW.md), [claims](CLAIMS.md) and [credits](CREDITS.md).

GitHub may show the MP4 as a download rather than an inline player. The local player uses the same file and requires no build, account, API key or paid service. No hosted deployment is included.

## What it demonstrates

A person with a 5.00 spending limit encounters a quick meal at 6.20 and a cooking option at 4.50. A matched illustrative scenario changes only the quick-meal price to 4.80. The authored choice and subsequent routine differ. A second person has a full freezer and retains the same authored choice across both offers. These details, prices and outcomes are invented, not approved participant records or evidence of causal effects. The duplicated buildings and population reveal are visual metaphors, not executed agents.

## Editable source

`src/` contains the Three.js scene, figure/motion layer and authored choreography. `public/` contains the character, animation and font assets, with their license notices. Private briefs, conversations and production notes are excluded. The original archive's historical README and old render scripts are not included because they described previous versions.

The scene was rendered offline frame by frame in the originating environment. To inspect scene source locally, install the declared dependencies with `npm install`, run `npm run film`, and open http://127.0.0.1:5260/film.html?fmt=land. This source installation and the declared dependency versions have **not been independently rebuilt in this review package**. The static MP4/player above is the portable review entry point.

The source initially draws a still. In the browser console, `await window.__film.ready; window.__film.frame(12.5)` draws the frame at 12.5 seconds. The `fmt=port` view is available in source, but a portrait MP4 is not included in this selected review package.

`tools/render-film.mjs` is an optional development renderer inherited from production. It requires a separately configured Chrome debugging endpoint; set `PORT=5260` to match this package's Vite port. It is not needed for playback. Full re-rendering and the source tools were not rerun here. The delivered edited audio mix is in `media/edited-mix.wav`. Rebuilding music with `tools/music.py` also requires obtaining the original track at the source in MUSIC-LICENSE.md.

## Music attribution

“Allada” by Kevin MacLeod ([incompetech.com](https://incompetech.com/)). Licensed under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). Edited for this film. The attribution must accompany redistributed previews and public posts.
