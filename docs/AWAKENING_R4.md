# Awakening R4 — multi-party hosting, persistent loadouts and native checkpoints

R4 preserves the R3 campaign rules and WASM module. The Unreal target remains the native game; no substitute engine or second browser project was introduced. The public branch contains only provisional game content.

## Verified server improvements
- Up to 32 configured two-player party instances per process (8 instances / 16 authenticated clients tested locally). Each party has its own WASM instance, SQLite database, credentials and loopback listener. This is instanced cooperative hosting, not a seamless public MMO world.
- A separate SQLite transaction reserves one writer for each canonical database path. Duplicate writers, including from another process, are rejected. Hard-linked databases are rejected; SQLite releases the reservation on process death. The lock is intended for local storage, not distributed filesystems.
- Each completed chapter grants three cosmetic crafting credits. Three recipes (mask, cloak, emblem) unlock after the respective chapter, costing 2/3/4 credits. Server owns the costs, unlocks, ownership, equipment slot and credit accounting. Duplicate crafting is idempotent. No stat advantages, purchases, or trading.
- Cultivation is a provisional 63-level, seven-realm progression foundation. Each realm has nine steps. For this build, 50 XP earns a step; completing the full introductory campaign permits entering realm two at level 10. Later trials are not implemented and their boundaries cannot be bypassed by XP. The balancing values are experimental, not published canon.
- Profile tables are additive to R3 saves, so the original journal and engine hash remain valid. A profile mutation is its own SQLite transaction. The /state response includes profile; POST /profile accepts only {"action":"craft"|"equip", "item":"catalog ID"} with the existing party bearer token. No client-owned XP, costs or identities.

Run from the project root (Node 22 with built-in SQLite; Python 3; Clang wasm32/lld):

```sh
python server/build.py build/zone.wasm
node server/zone.cjs provision build/party-a.db
node server/zone.cjs provision build/party-b.db
node server/cluster.cjs parties.json build/zone.wasm
```

Example `parties.json` (keep actual DBs and credentials private):

```json
[{"id":"party-a","dbPath":"build/party-a.db"},{"id":"party-b","dbPath":"build/party-b.db"}]
```

The launcher prints the loopback ports. The existing API and bearer-token rules apply to each party. Do not expose these ports to the public internet. A public account service, TLS termination, quotas, matchmaking, backups, migration, moderation and load tests at much larger scale remain necessary. The zone event journal retains R3's 10,000-tick cap; no long-running persistence claim is made.

## Native checkpoint and build gate
- CampaignSave is a portable, versioned, bounded command history with checksum and transactional replay. It accepts at most 100,000 actions, rejects invalid/truncated/corrupted files, and never imports into online character state. The checksum detects accidental corruption, not adversarial tampering.
- The Unreal pawn uses two alternating offline checkpoint files under Saved/Awakening. It loads the longest valid journal; writes the inactive slot and compares the readback before advancing; saves at interactions, respawn, every 12 actions and normal EndPlay. Synchronous file IO is not profiled in Unreal; a bounded crash may lose actions since the last checkpoint. Local save rotation and physical durability need native verification.
- The packaging script now locates the packaged game binary, launches it with `-SkellySmoke -nullrhi`, imposes a 120-second timeout, and requires both successful exit and a specific completion marker. The pawn's smoke path runs the same portable campaign driver, replays its final save and checks 3 chapters, 450 XP and 3 relics. It never touches real checkpoints. This is a headless gameplay/boot gate, not a graphics, input, FPS or networking test.
- Unreal's engine binaries, authorized download credentials and a Windows compiler are still unavailable in the current environment. No native Unreal package has been produced or run. On a provisioned Windows UE5 workstation use the existing `scripts/build_windows.ps1` instructions in R3. The new native integration is source-only until UHT/UBT, packaging, headless smoke and real visual QA succeed.

## Local evidence
- CMake Release and UBSan Debug builds / CTest passed. R1 126 assertions, R4 checkpoint 91 assertions; shared native driver completed 136 actions and 3 chapters.
- R2 WASM campaign: 134 checks, 140 actions, unchanged game rules.
- R3 network campaign: 190 assertions, 128 durable shared ticks, two clients complete all chapters.
- R4 cluster: 335 assertions, eight simultaneous isolated parties / 16 clients, complete campaign, cosmetic crafting and equipment, concurrent duplicate requests, spoof and token rejection, realm gate, restart and forced process-crash recovery.
- Prior combat 22, Resonance 84 and crossover 5 unittest cases pass. Node 22's built-in SQLite still emits its experimental warning.
- Hosted R3 portable validation passed; R4 hosted validation is pending. No new native graphics or sound evidence.

## Priorities after R4
1. Provision a compatible Unreal 5 and Windows C++ environment and execute the native gate. Verify actual screenshots and interactive play.
2. Replace primitive environment and character presentation with authored models/animation, then validate camera, action combat and audio in-engine.
3. Integrate a native client with the authoritative server, then add production identity and matchmaking. Expand dungeon encounters and persistent progression only with test coverage.
4. Author later realm trials, faction and non-combat progression, adaptive music, and approved Skelenese content. Keep private mythology and music out of public source. Underground remains separate and untouched.
