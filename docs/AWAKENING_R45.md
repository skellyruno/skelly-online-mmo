# R45 — R44 candidate rendering integration

Opt-in private candidate ZIP. R43 stays the default procedural build. R45 adds a restricted GLB runtime loader for verified R44 embedded assets, CPU-evaluated joint palettes and GPU vertex skinning, textured metallic-roughness and normal-map shading (derivatives extension), distance LOD selection where matching variants exist, returned character robes, seven mentors, seven summons, six campaign enemies plus Bound Echo, familiar rank variants, selected modular district meshes, and original WAV spell cue playback. Private asset data is not committed.

Build: `python web/build_expedition.py build-expedition.html --candidate-pack PATH_TO_R44_ZIP`.
Test: `python tools/build_candidate_pack.py PATH_TO_R44_ZIP candidate-pack.js; node tests/candidate_pack_tests.cjs candidate-pack.js`. The R44 import commandlet uses a separate candidate folder and does not overwrite canonical assets. Native Unreal remains untested. The local browser capture script uses an existing local CDP browser on port 9225 and /mnt/data; it is a controlled scene fixture, not full live gameplay.

Local 13/13 CTest, 42/42 campaign combinations, twin, loadout, academy, city regions, codex, lighting and cue regressions passed; 60 runtime candidates and 221 changing clip palettes. Actual WebGL captures used Mesa software graphics, no physical GPU performance claims. Native asset import, real sound playback, advanced PBR fidelity, memory profiling and asset quality/clothing seams remain outstanding. Existing procedural fallback remains available.
