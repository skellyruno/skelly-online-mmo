# Awakening R11: continuous-action transport and upstream implementation reuse

Baseline: R10 `481557e7`; preserve old campaign, saves, browser preview, and zone protocol. No Unreal engine or native visual verification is claimed.

## What actually runs

The new `action_zone` shared library exposes the original fixed-step action dungeon to a separate Python loopback server. Two bearer-authenticated identities can submit bounded input; the server owns positions, combat, the 20 Hz clock and all rewards. Input expires each step; only one pending command per actor, monotonic sequence, no client-supplied damage/time, no replay after completion, bounded HTTP bodies and connection concurrency. The default layout and existing two-player Waltz are unchanged. `/state` returns the full private party state; `/nearby` returns a proximity-filtered set of hero/guardian records. The latter is interest management, not an anti-cheat confidentiality boundary because the full party endpoint is retained.

Run locally:

```
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release
ctest --test-dir build -C Release --output-on-failure
python server/test_action_zone.py build/libaction_zone.so
python server/test_spatial_grid.py
python server/action_zone.py build/libaction_zone.so --port 8788
```

On Windows use `build/Release/action_zone.dll`. The server prints two ephemeral tokens for the local operator; don't publish them. No public binding, TLS, account system, durable trial progression or Unreal action client integration yet. Existing persistent campaign service is unchanged. This is the native combat server, not a complete MMORPG or graphical executable.

## Direct upstream implementation

`server/spatial_grid.py` ports the cell insertion/update/removal and nearby-query approach from SimonDev's MIT implementation, with sparse integer-coordinate buckets, bounded grid dimensions, deduplication and exact overlap checks. The original copyright and permission notice are in `THIRD_PARTY/SimonDev-MIT.txt`.

Source pinned at [`547884332ca650abe96264f7230702d36481b9bc`](https://github.com/simondevyoutube/Quick_3D_MMORPG/blob/547884332ca650abe96264f7230702d36481b9bc/client/shared/spatial-hash-grid.mjs). The source code was fetched and inspected, not just the README. The original file is JavaScript; our port is Python. arlozen/MMORPG and some-mmorpg are also relevant references for interest management and server routing. Do not copy restricted game assets or default insecure credentials. Other upstream licenses remain as previously documented in R10. No other upstream code or assets are incorporated in this milestone.

## Verification

- Release build: seven existing portable CTest suites pass.
- Two authenticated HTTP clients: 2,958 assertions; controlled server stepping through 732 fixed steps, all three phases, both rewards and one cooperative Waltz. Separate live-clock test verifies autonomous ticks and input expiration. Full snapshot agreement and AOI inclusion/exclusion tested. This is loopback, not public latency or scale validation.
- Spatial-grid regression: three test methods, 3,000 entities, 600 seeded query comparisons against brute force; deduplication, movement, deletion and bounds checks.
- Hosted workflow now runs the action service and grid tests on Linux and Windows. Hosted R11 results pending. R10 portable CI succeeded.

## Native executable blocker

Existing `scripts/build_windows.ps1` already provisions generated maps/assets and requires the actual packaged executable to pass both campaign and action smoke checks. UE5.5+ and Visual Studio C++/Windows SDK must be installed on a trusted Windows machine. Official engine download hosts are not reachable from the current sandbox; the Epic source repository was not accessible. No persistent runner registration, secrets, account login or paid cloud purchase was performed. A self-hosted runner executing public untrusted PRs is not recommended. Keep the draft PR and do not treat portable C++ Windows CI as an Unreal build. Real graphical/animation/audio validation, professional art, Unreal action client integration, further narrative/cultivation and production deployment remain open.
