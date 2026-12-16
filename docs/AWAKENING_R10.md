# Awakening R10 — native action-dungeon milestone

The flagship remains Unreal Engine 5.5+ / Windows, not the HTML preview. The existing C++/WASM three-chapter campaign and authoritative HTTP server are unchanged. New action rules are isolated from existing saves and online rewards until a versioned network integration is validated.

## Actual new code

- `ActionDungeon.h`: bounded 20 Hz (50 ms) fixed-step simulation in centimetres; sub-tile diagonal/cardinal movement, collision and range checks, resource regeneration, dodge invulnerability, autonomous boss pursuit, three health-based phases, committed telegraph radius/damage and recovery, per-hero fragment objectives, contribution rewards, and an optional two-hero Waltz. Two nearby living heroes must independently request the ritual within one second, each spend Pulse, and respect a shared six-second cooldown. This is a provisional action-dungeon design, not final combat balance or R9 canon.
- Native pawn: opt-in `-SkellyAction` (one hero) / `-SkellyActionDuo` (two players on one keyboard and one camera). Uses the existing native camera, scene, audio mixer and an in-world HUD. No old save IO in this mode, no account or online integration. The first player's movement uses WASD or arrows, F strike (tap or hold), Space dodge, E collect, G Waltz; second player IJKL, U strike, O dodge, P collect, H Waltz. T restarts after victory/defeat. Default campaign and `-SkellyOnline` remain unchanged. Physics uses a bounded grid-derived walkable mask with continuous positions, not full Unreal physics/navigation. Frame catch-up capped at five ticks. Native integration uncompiled here.
- The built-in new region is 25 x 19 cells (475 total cells, 379 walkable). Custom layouts up to 64 x 64 use the same validated simulation. `tools/compile_action_layout.py` accepts the existing World Foundry draft JSON and emits a bounded SKMAP1 file; `ActionLayoutIO.h` independently validates dimensions, markers, health, walkable connectivity, data size and syntax before use. No imports into old campaign saves. Invalid custom maps fail closed. `check_action_layout` verifies that a compiled map loads into the production action rules.
- Original R9 GLB candidate: optional `scripts/import_rig_candidate.py` imports via the Unreal editor, checks one skeletal mesh and six compatible named clips, canonicalizes paths, and rejects partial/incompatible assets. Native pawn loads the rig only when all six share its skeleton and preserves the old static-mesh presentation otherwise. Idle/walk and action cast/dodge clip selection implemented; animation quality, scaling and actual playback unverified. No third-party character or private artwork included.
- `scripts/build_windows.ps1` retains the existing engine/toolchain/asset preflight, adds optional `-IncludeRigCandidate` import gate, requires original campaign and new action-dungeon headless smoke success from the actual packaged game binary, and when the candidate is requested checks cooked rig/clip compatibility. No successful Unreal compile or package is claimed.

## Build and run on a provisioned Windows development computer

Install UE 5.5 or newer (UE5), Visual Studio C++ x64 build tools and Windows SDK. From the repository root (trusted checkout of this branch):

```powershell
.\scripts\build_windows.ps1 -EngineRoot 'C:\Program Files\Epic Games\UE_5.5' -Output 'C:\SkellyBuilds\AwakeningR10'
# Optional experimental rig import; use a different empty output directory:
.\scripts\build_windows.ps1 -EngineRoot 'C:\Program Files\Epic Games\UE_5.5' -Output 'C:\SkellyBuilds\AwakeningR10Rig' -IncludeRigCandidate
```

After a successful package, launch the executable with `-SkellyAction` or `-SkellyActionDuo` for the new mode. No flag launches the original campaign. For a World Foundry draft, use `python tools/compile_action_layout.py lantern_woods.draft.json world.skmap`, then run the action mode with `-SkellyActionMap="C:\path\world.skmap"`. The map argument is only accepted for the new offline action mode. The headless tests exercise rules, not physical graphics, input quality or networked Unreal clients. Do not distribute an unverified build as a stable release.

## Source review and reuse decisions

The nine repositories requested by the owner were reviewed at their accessible README/license level. They are architectural references, not dependencies. No upstream code or assets were copied or redistributed. Asset permissions must be verified independently of code licenses. User approval to integrate does not replace a third-party license.

| Repository | Evidence / license inspected | Decision |
| --- | --- | --- |
| [arlozen/MMORPG](https://github.com/arlozen/MMORPG) | MIT code; README explicitly restricts client assets to noncommercial study; Unity/C# state sync, AOI, shared spreadsheet-to-JSON definitions, state machines | Adopt validated data-driven layouts and separate input/combat states; retain server authority rather than trust reported positions. No asset reuse. |
| [simondevyoutube/Quick_3D_MMORPG](https://github.com/simondevyoutube/Quick_3D_MMORPG) | MIT LICENSE retrieved; README missing; project video describes shared client/server code, terrain and Node backend | Keep shared rule code and native presentation, use as visual/network reference only. |
| [jintiao/some-mmorpg](https://github.com/jintiao/some-mmorpg) | MIT; early Skynet/Lua/Redis prototype, login/character/movement/combat/AOI | Reference for isolation and routing; do not replace working server. |
| [otland/forgottenserver](https://github.com/otland/forgottenserver) | GPLv2 license text; C++ OpenTibia server emulator | Reference for scripted encounters and content; no code/asset integration in this milestone. |
| [suriyun-mmorpg/UnityMultiplayerARPG_MMO](https://github.com/suriyun-mmorpg/UnityMultiplayerARPG_MMO) | MIT; README identifies extension of Unity Multiplayer Action RPG Template | Reference only; template and assets may carry separate licenses. No Unity migration. |
| [liuxq/TestGame](https://github.com/liuxq/TestGame) | README Unity 5/KBEngine real-time combat, targeting/range, inventory/equipment/chat; LICENSE not retrieved | Reference for responsive controls and targeting; no copying. |
| [Ziden/MobileMMORPG](https://github.com/Ziden/MobileMMORPG) | LGPL 2.1 license text; chunked maps, party and crafting roadmap | Reference for chunked worlds and party progression; no copying. |
| [NoCode-NoLife/Melia](https://github.com/NoCode-NoLife/Melia) | README C#/.NET server, quests/stats/shops, compatibility with another game's client; LICENSE not retrieved | Reference only; no third-party game client/assets. |
| [notaspacecowboy/unity-mmorpg](https://github.com/notaspacecowboy/unity-mmorpg) | README account/character flow, position persistence, shops/equipment; LICENSE not retrieved | Reference only; our existing persistent profile design remains. |

Unreal's documented glTF Interchange translator supports skeletal meshes and animation payloads, but exact import behavior/naming is version-dependent. See [UE5.5 translator](https://dev.epicgames.com/documentation/unreal-engine/API/Plugins/InterchangeImport/Gltf/UInterchangeGLTFTranslator?application_version=5.5) and [AssetImportTask](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/AssetImportTask?application_version=5.5). The import is optional pending actual engine validation.

## Local evidence

- Release and UBSan Debug CTest: seven suites passed. Action-dungeon tests: 38 assertions, including solo and two-hero victory, phase transitions, real dodge avoidance, defeat, shared Waltz/cooldown, full 64x64 layout, malformed data and reward invariants. Shared action smoke uses actual fixed-step inputs, no direct state edits.
- World Foundry -> SKMAP1 -> native C++ layout runtime pipeline and eight malformed-draft cases passed. Existing editor 30 checks and rig structural test pass (17 joints, 1180 triangles, six clips).
- Existing WASM campaign 134 checks; local network 190 + 335 + 31 + 35 checks, 591 total; crossover five tests; original geometry and score tests pass. Hosted R9 portable CI passed. R10 CI pending at commit time.
- This environment has no Unreal Editor, UE toolchain or Windows compiler. UE-specific code, import/animation playback, native HUD, package smoke script and multiplayer action transport are unverified. No new visual screenshot claimed. No photorealistic materials, professional mesh/animation, complete cultivation or native online action combat yet. No background development claim. Quick4 offline kit not found; existing verified browser and rules test paths used.
