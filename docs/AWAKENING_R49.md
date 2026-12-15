# R49 — Cathedral and Memorial Woodland

Base: verified R48 commit 90fd05b11351f95d45b4de5a7db31664a156b2a5. The interrupted prior R49 local source was not recoverable; these changes resume from the exported authoritative snapshot. Existing district coordinates, story combat, XP, and settlement return anchor unchanged.

- Cathedral of the Returned (23×25) and Memorial Woodland (33×29), with reciprocal local passages through Cloister Garden; four NPCs and four discoveries. No new kingdom is claimed open.
- Server-owned, per-player SQLite conversation progress with bounded branch choices, local interaction requirement, stale/remote rejection and persistence. New text is provisional local lore. Two-character camera, with reduced-motion bypass, and inline keyboard-accessible response controls. No voice acting or full cinematic narrative system claimed.
- Cathedral uses authored stained glass, rose window, altar, stone ribs, roof and supplied vault/pillar geometry. Woodland uses collision-driven tree and headstone positions, layered distant land, soft foliage, continuous trail shading, original glows and ruined arch. Outdoor sky is layered CSS plus existing fog, not true volumetric rendering. Navigable terrain remains flat.
- Two new original 12-second loop-safe synthesized region motifs use existing sound toggle and crossfades. They are not recorded or professionally mastered soundtrack assets.
- Private R44 pack: four extra models, SHA-256 validation retained; procedural fallback remains available. No user asset bytes committed. Native Unreal remains unavailable.

Tests: server/test_city_conversations.cjs, tests/r49_scene_tests.cjs, existing city/discovery/campaign/twin/presentation tests, CMake/CTest, private pack validation and portable build. tests/capture_r49.cjs takes an optional private candidate JS pack and local Chromium CDP on port 9225, using real region-shaped fixtures. Its captures do not constitute live multiplayer, GPU performance, or physical Unreal evidence.
