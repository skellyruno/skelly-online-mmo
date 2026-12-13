# Awakening R3 — native engine integration and persistent cooperative zone

## Actual engine acquisition and native build
Unreal Engine remains the native target. No Unreal engine binaries, Epic credentials, or commercial assets belong in this public repository. Official Epic downloads: https://www.unrealengine.com/download and https://dev.epicgames.com/documentation/en-us/unreal-engine/install-unreal-engine . Install Unreal Engine 5 with Windows C++ toolchain (Visual Studio 2022 C++/Windows SDK, matching engine requirements). On a trusted Windows development workstation, from repository root:

```powershell
powershell -NoProfile -File scripts/build_windows.ps1 -EngineRoot 'C:\Program Files\Epic Games\UE_5.9'
```

Select the actually installed compatible UE5 version; the 5.9 example is not a verified engine pin. The script checks engine executables, builds the Editor target, generates a map and PlayerStart with the editor's Python commandlet, and runs UAT BuildCookRun. It refuses to overwrite a nonempty package output directory. Verify the produced executable, all levels, input, graphics, logs, and performance before distributing anything. Do not attach a persistent self-hosted runner to a public repository's untrusted pull requests. No Unreal or Windows packaging run has been performed here.

The new native standalone pawn reads the existing R2 C++ campaign. It has rule-driven 3D primitive geometry, camera smoothing, a HUD, queued actions, held movement, and an autonomous combat cadence. It is a source-level presentation adapter, not detailed final art or verified gameplay. The earlier adapter is retained. The final Unreal multiplayer replication and continuous action-combat design remain separate work.

## Persistent cooperative zone (local only)
Requires Node 22 with `node:sqlite`, Python 3, Clang and wasm32/lld. From repository root:

```sh
python server/build.py build/zone.wasm
node server/zone.cjs provision build/party.db
node server/zone.cjs serve build/party.db build/zone.wasm 8787
```

Provisioning generates two unique bearer tokens, prints them once, and stores hashes only. Keep tokens and database private. Server binds only to 127.0.0.1. GET `/state` and POST `/action` require `Authorization: Bearer <token>`; POST JSON contains `action`, `note`, `sequence` integers only. Actions use the existing World enum; sequences must increase. State includes shared enemy, map, markers, both players, individual inventories, and campaign progression. Both players must explicitly vote to advance each completed chapter. Default fixed cadence is 450ms; autonomous combat ticks continue while a living player is engaged. Actions and idle combat ticks are appended durably before results are sent; restart replays the event journal. A different engine hash requires explicit save migration. The ledger is deliberately capped at 10,000 ticks. The prototype supports one party per database, not public-world scaling, account recovery, TLS, anti-abuse infrastructure, durable snapshots, character migration, trading, or production MMO hosting. Do not expose directly to the internet.

Test: `node server/test_zone.cjs build/zone.wasm`. Tests use real local HTTP sockets, separate bearer identities, repeated database reopen, deterministic command-gated mode for scripted coverage, plus an actual autonomous timing test. Three consecutive runs: 190 assertions, 128 durable shared ticks per run; both players completed all three chapters, both dungeon seals, earned 450 XP and three relics, retained progress on restart. Wrong chords, spoofed identity/HP, replay, duplicate rewards and unilateral chapter advance rejected. Prior R2 campaign (134 checks), R1 rules (126), combat (22), Resonance (84), crossover (5 cases) pass. Local Node warns that SQLite is experimental. Windows CI is portable rules only, not Unreal.

## Boundaries
No unpublished manuscripts, recordings or private story content added. Underground remains untouched. The seven-realm cultivation design, authored models, full action combat, adaptive soundtrack, equipment/crafting/factions, language integration, linked accounts and crossover live delivery still require implementation and validation. No unverified merge.
