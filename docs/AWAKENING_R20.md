> Imported R20 development notes. Historical supplied claims are not independent verification; see AWAKENING_R21.md for current tested scope.

# Awakening R20 — Cultivation Realms, Ethereal Waltz, Faction Economy, UE5 Rig & Gothic Renderer Upgrade

Base: Skelly Online R19 Private Development Package (preserving 100% of R16/R19 C++ simulation, WASM parity, authoritative server, Unreal Engine 5 flagship project, settlement/checkpoint compatibility, and Experimental Unity starter).

## Implemented in R20
1. **Portable C++17 Flagship Systems (`Source/SkellyOnline/Public/` & `CMakeLists.txt`)**:
   - `CultivationRealms.h` (`tests/cultivation_realms_tests.cpp`, 21 checks passed): Seven Cultivation Realms × 9 stages (63 stages; provisional names *Hollow Spark* through *Eternal Cycle*), breakthrough trial + Resonance mastery + relic attunement gates (preventing pure XP grinding), spiritual stat bonuses, region access tiers, and Reincarnation Cycles.
   - `EtherealWaltz.h` (`tests/ethereal_waltz_tests.cpp`, 10 checks passed): Cooperative musical magic linking 1–6 players within aura radius, valid Skelenese triads (`1-2-3`, `2-3-4`, `1-3-4`, `3-1-4`), crescendo charge, AoE harmonic damage + party ward + vitality restore, and `accessibilityAutoSync` so precision rhythm is optional.
   - `WorldFactionEconomy.h` (`tests/world_faction_economy_tests.cpp`, 9 checks passed): Three factions (*Keepers of the Cycle*, *Resonance Artisans*, *Hollow Wardens*), dynamic regional supply/demand market pricing, guild treasury marks, and 5-stage civilization rebuilding (*Central Beacon* → *Artisan Workshop* → *Moonlit Watchtower* → *Resonance Spire* → *Sanctuary Hall*).
2. **Unreal Engine 5 Flagship Components (`Source/SkellyOnline/Public` & `Private`)**:
   - `USkellyAnimationComponent`: Locomotion state machine (Idle, Walk, Run, Sprint, Strafe, AttackCombo, Dodge, Parry, MusicalCast, EtherealWaltz, GatherOrCraft, HitReact, Death), foot IK grounding weight, and velocity-driven cloak wind sway.
   - `USkellyCameraRigComponent`: Smooth third-person camera presets (`CinematicGothic`, `Follow`, `Overview`) with adjustable spring-arm zoom and over-the-shoulder socket offsets.
3. **Gothic 3D Renderer & Seven-Tab Journal (`web/world3d.js`, `web/gothic_hud.js`, `web/build_expedition.py`)**:
   - Upgraded WebGL fragment shader with wet-stone specular moonlight sheen, emerald portal floor reflections, volumetric low-lying mist, and ACES filmic tone curve.
   - Added sculpted 3D gothic landmarks to Lantern Square (outside collision boundaries): Monumental Hooded Skull Cliff, tattered crimson gothic archway banners, glowing Skelenese Runestone monolith, and reflective eastern moonlit stream.
   - Wired Seven Cultivation Realms, Ethereal Waltz accessibility status, and Faction Standing into the 7-tab Gothic Journal (`Skills` & `Rituals` tabs) without breaking pause/modal/mobile behavior.
   - Added `--prebuilt-wasm` to `web/build_expedition.py` to reproduce both `PLAY_R20.html` (zero private art) and `PLAY_R20_Private.html` with the exact audited R19 WASM binary.

## Local Verification Evidence
- All 10 preserved R19 C++17 test suites + 3 new R20 C++17 test suites (`13/13` passed, `-Wall -Wextra -Wpedantic -Werror` with `g++ 12.2.0`).
- Native shared library `libaction_zone.so` built cleanly; `server/test_entity_delta.py` (`2/2` passed), `server/test_action_zone.py` (`2,958` HTTP action checks passed, 3 boss phases, 1 Waltz), `server/test_spatial_grid.py` (`3/3` passed).
- Settlement & Checkpoint suites: `850` settlement assertions + `59` checkpoint/progression/housing assertions passed.
- Procedural assets: `test_character_rig.py` (17 joints, 6 clips), `test_geometry.py`, `test_score.py` all passed.
- Offline package audit: `test_offline_package.py PLAY_R20.html` passed (`5` scripts parse, zero remote tags, zero private JPEGs in public build).

## Honest Scope & Environment Limits
- Unreal Engine 5.5+ Editor, Visual Studio MSVC, Windows SDK, Clang WASM linker, and Blender are not installed in this Linux container; UE5 `.uproject` compilation and Windows `.exe` packaging must be executed on Windows via `Source/scripts/build_windows.ps1`.
- High-poly sculpted skeletal FBX/GLB character models, cloth physics simulation, and hardware GPU Lumen/Nanite rendering require authoring/importing in Blender + Unreal Engine 5.
