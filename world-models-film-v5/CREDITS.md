# Credits and asset provenance (v5)

This is an illustrative film. Its people, choices, prices and outcomes are invented; it is not a research finding or a depiction of Sapien’s simulation engine.

## Music

The final encodes use the edited music in `media/edited-mix.wav`. The regenerated final cues are unchanged from r8.

Required attribution:

> "Allada" by Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License, http://creativecommons.org/licenses/by/4.0/. Edited for this film.

Source: Kevin MacLeod, “Allada” (`audio-src/Allada.mp3`), CC BY 4.0. The arrangement was cut and reordered, with a low-pass sweep and dropout at the decision pause, fades and level normalization. Contact sounds were synthesized locally by `tools/music.py`; no third-party sound samples were used. See `MUSIC-LICENSE.md` for source and licence details.

## Asset ledger

| Element | Source | Licence / status |
|---|---|---|
| Rooms, tower, shop, plinths, products and tags, furniture, appliances, textures, forked path and population buildings | Procedural project geometry and textures in `src/building.ts` and related film source | Project code; no third-party model or texture used for these elements. |
| Maya (`Female_Adult_02`) and Dev (`Male_Adult_07`), including meshes, rigs, textures and baked whole-body animation clips | Microsoft Rocketbox avatar library, https://github.com/microsoft/Microsoft-Rocketbox | MIT according to the repository `LICENSE.md`; notice retained at `public/assets/character/ROCKETBOX-LICENSE.md`. Modified in presentation and used with project-authored choreography. |
| Cameras, timing, gaze, reach, poses, carried objects and interactions | `src/film.ts`, `src/filmstory.ts` and related project code | Project-authored. |
| Typeface: Onest | `public/assets/fonts/onest.woff2` | SIL Open Font License 1.1; copy at `public/assets/fonts/onest-OFL.txt`. |
| Wordmark “sapien” | Typeset in Onest, following the live-site wordmark styling | Not the official logo asset. |
| Music | Kevin MacLeod’s “Allada” and locally synthesized contact sounds | CC BY 4.0 for “Allada”; project code for contact sounds. |

## License verification for this review package

The current Microsoft Rocketbox repository LICENSE.md was reopened on November 14, 2026 and states MIT, copyright Microsoft 2020. Its notice is retained with the character files. The older announcement title does not change the current repository license text. The music publisher offers a free attribution-based license; the track, license link and editing credit are provided above and in MUSIC-LICENSE.md. The typeset wordmark and visual direction remain a proposal, not an official approved brand asset.
