# Awakening R22 — Persistent settlement and private workshop

R21 source consolidated in draft PR #1 at `784e034db660da2e17ae1077368d96c4864fe4df`. R22 is additive: no replacement of Unreal, combat, legacy saves, or existing server identities.

## Implemented
- Authenticated `GET/POST /settlement` on the existing loopback zone. Uses existing R21 settlement rules, server-owned checkpoints in a new SQLite table, exact next sequence, server monotonic 50ms pacing, atomic state writes, bounded input fields and no client checkpoint imports. Each accepted command advances one simulation step, including rejected gameplay actions; clocks do not advance while disconnected. Per-player state and derived regional totals; standing (20 per appropriate restored property) is earned from actual construction. This is not a shared-world town, membership, treasury, market economy or public MMO deployment. No new native or browser online client wiring; offline preview remains separate.
- Restored workshop becomes an enterable 9x9 interior, with workbench, lantern rack and Resonance shrine. Resource costs, collision, entry/exit and furnishings validated by the same settlement rules. v3 checkpoints include interior and furnishings only when needed; v1/v2 remain supported, invalid imports leave state unchanged. Private preview uses a neutral cutaway backdrop indoors rather than floating on the supplied vista.
- Native GLB rig candidate now embeds original 128x128 color, normal and ORM maps for cloth, bone and metal, with UVs; 17 joints, 1,180 triangles, 6 clips unchanged. This is procedural PBR data, not a professional asset. Existing Unreal import script generates it on fresh import; already-imported approved assets are not overwritten. No actual Unreal or GPU validation.

## Evidence
- 13/13 Release CTest suites; 850 base settlement, 59 checkpoint, 82 reconstruction, 45 new workshop checks.
- 7,429 persistent settlement checks / 7,342 durable commands including all five reconstruction projects, interior furnishings, independent authenticated identities, replay/forgery/rate rejection, and restart recovery. Accelerated monotonic clock in direct test only; HTTP auth and persistence separately exercised.
- 80,919 native/WASM state values across 977 simulation steps; 2,958 action HTTP checks and 1,466 actual snapshots; 190+335+31 legacy network checks; 9 transport checks; entity-delta and spatial tests passed.
- GLB structure, UVs, embedded PNG CRCs and animation/skin data validated. Fresh legacy WASM same output basename matches R21 exactly; different filename changes custom name section. Existing strict hash gate retained.
- Complete workshop browser interaction test passed before visual refinement. Extended recapture timed out; final focused desktop overview and mobile restore/capture passed after correcting indoor backdrop and framing. All screenshots actual software-rendered preview; no Unreal screenshots. Final public HTML scripts parse, no remote assets or private JPEGs.

## Limits
Unreal/Windows toolchain unavailable; no executable, professional character asset or photorealistic environment claims. Later realm trials, broader interconnected world, live faction membership/shared buildings, and graphical online town client remain open. Quick4 offline kit not found. Private supplied artwork stays outside public repository. Keep draft pending hosted CI.
