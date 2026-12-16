# Awakening R23 — Social foundations

R23 consolidates R22 and fixes the missing `<string>` includes that caused the R21 hosted MSVC failure. All gameplay remains compatible with existing campaign journals and settlement checkpoints. Native Unreal remains the flagship target.

## Implementation
- Add authenticated `GET /social` and `POST /social` to the existing loopback two-account zone. Separate monotonic command sequences and 250 ms rate limit; party and allegiance changes commit in the same SQLite transaction. Invitation consent, decline, revoke, leadership transfer and leave. This is an opt-in social party, not a change to combat matchmaking or reward sharing.
- Voluntary faction allegiance gated by actual settlement construction standing (20 points); renunciation and distinct unproven/welcomed/trusted reactions. No invented client credits or private lore.
- Settlement presence requires an authenticated social heartbeat and expires after 15 seconds. Location is derived from server-owned settlement checkpoints. Private workshops are scoped by owner. Five predefined social signals, sent only to currently present same-room recipients, expire after 30 seconds; history is bounded at 64 messages and deliberately not persisted. No free-text chat or public moderation claims.
- Shared 30-minute day/night cycle starting at 22:00, derived from a persisted server epoch. Exposed through the social API; not connected to the graphical renderer yet. Server wall-clock adjustment can affect displayed time; gameplay time and economy remain independent.

## Upstream study (reference only)
- EQEmu `8cc44c5` common/faction.cpp: reputation-to-reaction thresholds; GPL-3.0-or-later. Original Skelly thresholds, names and code.
- OpenCoreMMO `1d485f7` src/Core/NeoServer.Domain/Party/Party.cs: consent-based invitation and leader transfer; GPL-3.0. Original SQLite implementation, no copied source.
- LIKELIKE `e323a41` server.js: room-scoped interaction and disconnect cleanup; LGPL-2.1. Original bounded signals and leases, no copied code or client-trusted room routing.
- MirForGodot `3441b34` engine/scripts/world/map/time_zone.gd: time-derived scene phase; no root license located. Original server clock, no upstream code or assets copied.

## Evidence
- 13/13 Release CTest suites passed locally. R21 Windows job failed for missing string headers; R23 fixes those headers, hosted recheck pending.
- 63 new social assertions including real authenticated HTTP, invitation consent, private-room boundaries (fixture), replay rejection, expiry, clock and restart. 7,438 persistent settlement checks including full real progression, 7,342 durable commands, actual private interior and construction-earned pledge persisted through server restart.
- 850 base + 59 checkpoint + 82 reconstruction + 45 workshop assertions passed. 190 two-client + 335 cluster + 31 journal + 35 live-view checks passed. 2,958 action HTTP checks, 1,466 live snapshots, entity delta tests passed. 977 native/WASM ticks, 80,919 scalar matches; default offline package parse and asset validation passed. GLB 17 joints, 1,180 triangles, 6 clips and nine embedded PBR maps validated.
- No new graphical changes or screenshots in R23. R22 playable preview and art remain distinct from the authenticated server. No Unreal compiler or Quick4 kit available. No public deployment, shared economy, larger parties, native executable, professional art or full cultivation claim.
