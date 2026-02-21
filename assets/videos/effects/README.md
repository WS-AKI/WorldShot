# Summon Effect Videos

Keep summon videos in this folder and map them in `src/config/summon-effects.ts`.

## Current rank mapping

- `N` -> `summon-n-blue-digital-lite.mov`
- `R` -> `summon-r-magma-lite.mov`
- `SR` -> `summon-sr-golden-runes-lite.mov`
- `UR` -> `summon-ur-massive-lightning-lite.mov`

## Hatch transition mapping (photo -> baby reveal)

- `N` -> `hatch-n-glowing-blue-lite.mov`
- `R` -> `hatch-r-thick-rocky-lite.mov`
- `SR` -> `hatch-sr-intricate-golden-lite.mov`
- `UR` -> `hatch-ur-all-energy-lite.mov`

## Evolution mapping (baby -> adult)

- `SR WATER 01` -> `evolution-sr-water-spiraling-lite.mov`
- `UR FIRE 01` -> `evolution-ur-fire-ground-cracks-lite.mov`
- `SR DARK 01` -> `evolution-sr-dark-singularity-lite.mov`

## Naming rules

- `summon-[rank]-[theme]-lite.mov` for runtime-optimized in-app assets
- `hatch-[rank]-[theme]-lite.mov` for hatch transition assets
- `evolution-[rank]-[theme]-lite.mov` for evolution transition assets
- `summon-[rank]-[theme]-mobile.mov` for intermediate compressed assets
- `summon-[rank]-[theme].mp4` for original source backups (store outside this repo)
- `summon-[rank]-[theme]-watermarked.mp4` for temporary/watermarked variants

## Size target for mobile

- Prefer `<= 3 MB` per summon video for smooth download/install size.
- Current compressed set: about `13 MB` total (`41 MB` original -> `13 MB` compressed).
- Current hatch transition set: about `10 MB` total.
- Current evolution set: about `12 MB` total.
- Compression command (macOS): `xcrun avconvert -p Preset960x540 ...`
