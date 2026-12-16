# Optional crossover and Resonance — development proposal

## Product boundaries
- Online remains Windows-first, multiplayer-first and solo-friendly. Underground remains a separately playable browser experience. Neither requires progress in the other.
- Use optional linked/shared identity and account-bound collectible entitlements. Crossover grants must not affect competitive power, required quests, essential equipment or progression.
- Example flow: verified discovery in one experience -> trusted issuer -> authenticated claim -> durable grant ledger -> destination inventory or website content. Codes are optional; linked accounts can claim through the account UI. Anonymous discovery may be supported through later account linking; do not trust client proof or browser storage.
- A public puzzle answer is not an entitlement token. Use server-minted, unguessable, expiring account-bound tokens; rate-limit, avoid secret logging, and support recovery. The local 43-character prototype is not a final human-entry format.
- Production services require authenticated issuer identity, server-side discovery proof, authenticated account mapping, audit/revocation policies, rate limits, TLS, migration/backup, and idempotent inventory delivery. Do not expose the local functions directly as endpoints. The grant ledger is not a deployed inventory or account system.

## Musical gameplay
Resonance is a proposed musical magic system. Prototype ordered relative intervals: major and minor triads in any of 12 roots. Gameplay should use readable symbols, visual/tactile cues and optional sound, not require music theory, precise timing, or a microphone. Test combat feel before selecting actual spell effects, cooldowns or balance. No new canon is established here.
- First playable: two contrasting phrase-triggered abilities; compare with normal action combat. Server owns valid spell actions, resources, range and effects. Add per-player session binding and reset rules.
- Score: start with native engine audio, adaptive exploration/combat layers, musical transitions and spatial cues. Music playback cannot dictate authoritative simulation timing. Test with synthetic or explicitly licensed audio, never unpublished private recordings.
- Future: cooperative harmonies, optional musical puzzles, unlockable soundscapes and instruments. Do not gate core progression on rhythm accuracy or audio perception.

## Ecosystem integration
- Unreal handles rendering, world simulation, physics, animation, networking and initial audio presentation. Final version selection and build validation pending.
- SkellLang is experimental audio tooling: investigate build-time generation of validated musical definitions and DSP assets, rather than making the game depend on an unverified language runtime. SkellNative is an experimental native audio foundation: consider isolated, bounded DSP adapters only after profiling, API validation, packaging and licensing review. SkellCore and SkellForge are potential shared tooling. No mandatory dependency or custom renderer.
- Read the shared SkellWorld development rules. Keep private canon, unpublished music and unreviewed assets outside this public repository. Preserve the separate Underground implementation; no website deployment in this milestone.

## Reproducible local evidence
- `python3 experiments/crossover_smoke.py`: 5 unittest cases passed, including 16 concurrent attempts for a single entitlement (1 grant, 15 already granted); wrong-account, malformed, expiry, reissue, two-direction and reconnect checks. SQLite local only.
- `g++ -std=c++17 -Wall -Wextra -Wpedantic -Werror -fsanitize=undefined -DSKELLY_RESONANCE_TEST experiments/resonance_smoke.cpp -o resonance_smoke && ./resonance_smoke`: 84 checks passed, including every root, two isolated instances, invalid inputs, replay rejection and reset.
- Prior combat experiment preserved. Neither new experiment is integrated with the game engine or network.

Next gate: actual engine project, playable movement and one test encounter, score/visual cue integration, then two real clients; only then integrate authenticated crossover in a test environment.
