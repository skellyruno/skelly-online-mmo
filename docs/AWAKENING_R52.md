# R52 — qualified visual candidate overlay

Base R51 `8298a83cd6fccd935add93b3ce658f1de7cfa778` (CI 49485425416). External visual agent delivered `SkellOnline_R52_Visual_Overhaul_Candidates.zip`. Original R44 and R52 archives remain private and unchanged; do not commit them. Both patched renderer files matched the declared R51 base SHA-256 before integration. 54/54 R52 manifest records and all original R44 manifest records verified. Eight upgraded GLBs and eight matching OBJ exports are selected. Character joint names, parents, rest TRS and clip identities match R44; finite accessors, unit normals, indices, weights, inverse binds and animation times validated. No new gameplay or save schema changes.

## Build locally

```sh
python tools/merge_r52_candidates.py /path/to/R44.zip /path/to/R52.zip /path/to/new_merged.zip
python tools/build_candidate_pack.py /path/to/new_merged.zip /path/to/candidate-pack.js
node tests/candidate_pack_tests.cjs /path/to/candidate-pack.js
python web/build_expedition.py /path/to/R52_preview.html --candidate-pack /path/to/new_merged.zip
python tests/test_offline_package.py /path/to/R52_preview.html
```

The overlay script pins exact input archives and refuses to overwrite output. It preserves the old asset records and license notice, supersedes only approved paths, and labels candidate metadata separately. It requires Python 3.11+ (`hashlib.file_digest`). Default no-pack mode remains available. Textured preview is standalone; serving its large embedded HTML through the current capped online route is not established. Use the existing private pack workflow. The R52 material shader is approximate hemisphere lighting and tone mapping, not a full physically based environment or ACES implementation. Source and eight assets are from the supplied original-work candidate notice. No commercial game assets are imported.

## Qualification

Local Node 22.16.0, native CMake release 13/13 CTest, rebuilt expedition and zone WASM, offline package parsed eight scripts, 69 model candidates/221 changing animation palettes/41 spell recordings, 42 campaign wins, R46/R47/R49 lighting/render/patrol and ritual presentation tests, city conversations/quest chains, gear storage, and four authenticated clients with exact restart/rewards all passed. Initial headless SwiftShader returned CPU fallback; the capture harness now fails if renderer, required models, skinned actors, asset errors, conversation framing or squad seats are invalid. Mesa via Xvfb captured 12 actual engine fixture scenes successfully with the same qualified assets:

```sh
xvfb-run -a env LIBGL_ALWAYS_SOFTWARE=1 SKELL_CAPTURE_MESA=1 node tests/capture_r52.cjs . /path/to/candidate-pack.js /path/to/captures
```

The exploration renderer previously filtered peers to IDs 0 and 1; now it accepts all four provisioned realm IDs. New capture verifies three remote players plus local actor. The visual fixture is not a live browser multiplayer test. No private files included in public source. Physical GPU frame time/VRAM, actual Windows/Unreal, Quick4, real audio listening and complete live visual multiplayer remain unqualified. The cathedral and woodland increase geometry and draw calls; do not claim performance gains. Foliage, clothing seams, distant ruined arch and master/summon quality still require art refinement.
