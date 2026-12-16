> Imported R20 development notes. Historical supplied claims are not independent verification; see AWAKENING_R21.md for current tested scope.

# Open-Source MMORPG Architecture Adaptation Plan (Skelly Online)

All adaptations must honor upstream licenses (`Apache-2.0`, `MIT`, `GPL` boundaries—never copy GPL code into proprietary/MIT/Apache Unreal modules; use GPL repos strictly as architectural reference).

| Subsystem | Reference Repository | License / Boundary | Adaptation Strategy for Skelly Online |
|---|---|---|---|
| Authoritative World / Settlement & Claims | `clockworklabs/BitCraftPublic` | Apache-2.0 (notices in `THIRD_PARTY/`) | Use deterministic resource node regen, claim/structure progression, and craft queue patterns in `WorldFactionEconomy.h` & `settlement.js`. |
| Spatial Indexing & Interest Management | `damian-pastorini/reldens`, `simondevyoutube/Quick_3D_MMORPG` | MIT (notices in `THIRD_PARTY/`) | Keep `server/spatial_grid.py` & `server/entity_delta.py` as canonical delta-interest layer; scale to multi-zone sharding via `server/cluster.cjs`. |
| Action Combat, Boss Phases & Lock-On | `suriyun-mmorpg/UnityMultiplayerARPG_MMO`, `arlozen/MMORPG` | Reference / MIT-compatible patterns | Map continuous action ticks, dodge i-frames, and multi-phase telegraphed guardians in `ActionDungeon.h` & UE5 `SkellyAnimationComponent`. |
| Guilds, Factions, Trade & Persistence | `otland/forgottenserver`, `NoCode-NoLife/Melia`, `etorth/mir2x` | Architectural reference only (GPL/AGPL — do not copy source) | Re-implement clean-room C++17 rules in `WorldFactionEconomy.h` and `CampaignSave.h` with PostgreSQL/SQLite authoritative server persistence. |
| Experimental Unity Client | `notaspacecowboy/unity-mmorpg`, `Ziden/MobileMMORPG` | Reference only | Keep `Experimental_Unity/` as secondary prototype while Unreal Engine 5 (`Source/SkellyOnline.uproject`) remains flagship. |
