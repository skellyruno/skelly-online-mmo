# R19 — Unified Gothic Edition

Base: R16 `6c9a7fb39f6149a1a97d8452c6a8c29d702d3220`. R16 hosted CI passed. R18 supplied by the owner is an experimental separate presentation/client and Unity starter; all baseline C++ and settlement rules are retained. No engine migration, database changes, remote server changes, new combat balance, or artwork upload.

## Implementation
- Original HUD inspired by the supplied layout, with seven live-state journal sections, keyboard-dismissable modal, compact mobile navigation, real quest and profession data. Opening the journal pauses local simulation and clears held input; no simulated online claims.
- Optional private JPEG embedding (`--private-art-dir` accepts four specified names); actual portraits, illustrative codex/map art and a distant 2D matte. The default public build embeds no supplied artwork and uses the original procedural sky. No CDN or external font request. Supplied asset provenance not established; keep outside public repository and do not distribute publicly.
- Shared existing renderer, not the supplied Three.js scene: layered moving cloth, original decorative greatsword, detailed earcups, gate arch detailing, leaf litter, bounded atmospheric particles, richer surface grain and closed subfloor geometry. GPU fog/material shader revised; browser GPU unavailable. Software depth-buffer screenshots inspected. Synthetic context-loss recovery replaces the canvas and preserves current visual state. This is not PBR, cloth simulation, professional rigging or an Unreal screenshot.
- Optional hardened Electron source launcher, no automatic dependency install, no preload, blocked external requests, navigation, popups and permissions. Electron runtime/installer not available, source syntax only checked. Supplied Unity starter retained privately as alternative, not compiled or integrated. Unreal remains flagship, unchanged.

## Reproduction
`python web/build_expedition.py Skelly_Online_R19.html` (requires clang wasm linker).
For private use only: `python web/build_expedition.py Skelly_Online_R19_Private.html --private-art-dir /path/to/local/supplied/art`.
`python tests/test_offline_package.py Skelly_Online_R19.html`.
Optional Playwright checks: `python tools/test_gothic_hud.py Skelly_Online_R19.html Skelly_Online_R19_Private.html`.
Use `--manual` with existing `tools/test_resonant_preview.py` and `tools/test_settlement_checkpoint_ui.py`.

## Local evidence
- Exact preserved R16 C++ source: 10/10 CTest; 850 settlement + 59 checkpoint/progression assertions.
- Fresh R19 WASM against native R16 action library (unchanged source): 977 ticks, 73,095 matching scalar values, 3 arts, victory.
- 2,958 HTTP action checks, 1,466 native snapshot validations, 2 delta tests, 9 preview transport checks.
- 32 final real-browser checks for public/private HUD, actual journal state, pause, mobile width, zero remote requests, image load, and synthetic context loss.
- Before final subfloor-only refinement: complete browser expedition, 3 arts, victory, reset, mobile, live keyboard/timer/audio; workshop reconstruction, download, fresh-page restore, invalid import atomicity, mobile. Exact final screenshots inspected and final focused browser test passed. One combined browser command timed out; individual focused rerun passed.
- Browser file URL navigation is blocked by the environment; exact HTML bytes tested via page content. WebGL context unavailable even with SwiftShader flags; hardware shader behavior, performance, real GPU context loss, native Unreal/Unity/Electron builds unverified. Quick4 kit not recovered. Main untouched.
