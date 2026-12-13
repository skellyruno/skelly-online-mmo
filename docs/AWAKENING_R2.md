# Awakening R2 — portable playable development client

The Unreal project remains the native MMO target. This offline solo client compiles the existing C++ gameplay rules to WebAssembly, with three playable chapters, two distinct dungeon layouts, harmony seals, guardian encounters, dodge/respawn, and cumulative rewards. It is an overhead turn-based prototype, not the final 3D or multiplayer game. Public dialogue is provisional. No manuscript, unpublished music, or private story content is included.

## Build and run
Install Python 3, Node.js, and Clang with wasm32/lld support. Run `python web/build.py Awakening.html`, which compiles the freestanding bridge, runs the WASM campaign regression, and embeds the verified module in a single offline HTML file. Open the file in a modern browser; no server, accounts, or external assets are required. Browser policies can prohibit local files. Use a trusted local server if needed. Start with Interact, then WASD/arrows, E Interact, F Pulse, Space Dodge, R Rest, T Return after falling. Notes are clickable. Sound is optional; no precise timing required. Progress is session-only; do not treat local state as authoritative multiplayer data.

## Validation
- CMake release native R1 regression passes; old combat (22), Resonance (84), and crossover (5 cases) pass.
- WASM campaign: 134 assertions, 140 actions, all three chapters complete, 450 XP and three relics. Wrong seals rejected; correct harmonies accepted; no duplicate completion reward. The engine is initialized explicitly once to prevent resets between exports.
- Chromium desktop startup, input, shard pickup and mobile overflow smoke pass using loaded HTML content; direct file navigation is blocked by the sandbox browser policy.
- Actual Unreal build, 3D scenes, animations, network transport, durable saves, sound listening quality and Windows packaging are NOT verified.

## Next gate
Compile the Unreal target in a suitable environment; build movement, level assets and controller, integrate the rules via a validated authority-side API, then test actual clients. Keep the optional crossover isolated from competitive progression. Do not publish private canon or modify Underground.
