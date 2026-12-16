# R35 — Hollowwood economy and weather

Town-side spendable balances are lifetime authenticated material totals minus transactionally recorded debits. A repeated synchronization never restores spent materials. At the Road Trader, one Warden Bone buys two timber, one Stalker Fang buys two stone, and one Sentinel Shard buys one echo. These are actual resources in the existing settlement checkpoint. At the Bellsmith, materials craft three unique accessories; owners may equip them in separate wilderness cosmetic slots. They do not change native combat attributes or currently render on the character mesh. No client-set amounts, account selection or grant calls. Both exchange sides commit atomically, capacity is respected, and successful commands consume a persistent sequence. Existing native combat binary and journal signatures remain unchanged.

The server weather labels now affect both WebGL and software rendering density and palette, using cache keys that include weather. This is atmospheric distance fog, not a native volumetric simulation. The actual running visual result remains unverified.

Added regression for real town checkpoint exchanges, ownership, capacity rollback, replay and reload, plus weather palette checks. Full CI, interactive browser and Unreal gates remain separate.

Review correction: sky blending remains in 8-bit RGB space, while fog remains normalized. Economy requests pause movement commands and synchronization invalidates the cached spendable inventory.
