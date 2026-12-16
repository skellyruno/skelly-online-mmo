# R76 — Blender / Unity native client candidate

Baseline: Skell Online MMO `8b87d467af5f0bf819c760563f3d595d57b6216e` (R75). No replacement of the live WebGL client, Sovereign HUD, existing Unreal candidate, game rules, or Underground. Blender is an editable asset workflow; Unity is a separate experimental native renderer. Do not merge or ship an engine build without direct qualification.

## Restore exact art, without importing private art into Git

Keep the three R71 asset archives and private workspace outside the repository. They are the recovered mixed-revision pack, not a complete R68 pack. Original GLB files are immutable. The manifest records the pinned archive hashes and source provenance. `prepare_assets.py` validates every archive/member and extracts atomically to a new directory. `blender_export.py` opens each GLB in a clean Blender process, packs editable source and creates FBX; no remesh, rig renaming, or destructive decimation. The batch gate refuses missing source animation names. Unity staging refuses overwrites and hashes every exported FBX. The Unity editor builder checks imported skeletal presence and source clips, builds prefabs/controllers and the Graveyard arena using actual asset identities.

## Windows or Linux artist station (Blender 4.5 LTS + Unity 6)

Commands from repository root (Python 3, use a real installed Blender executable):

```text
python native/unity/tools/prepare_assets.py PATH_TO_R71_ARCHIVE_FOLDER PRIVATE_SOURCE_DIR
python native/unity/tools/export_batch.py --blender PATH_TO_BLENDER_EXECUTABLE --source PRIVATE_SOURCE_DIR --output PRIVATE_EXPORT_DIR
```

The default batch exports 21 selected models; `--all` exports 80. `.blend`, `.fbx`, export reports remain in the private export directory. Blender may alter imported clip naming or materials; a missing clip is a blocking error, not a reason to weaken checks. Inspect every converted animation and material. FBX does not guarantee metallic/roughness/normal texture parity with GLB. Author/fix PBR materials in Blender and verify actual Unity import. No engine exports have been produced in this session.

Create a new Unity 6 LTS **3D Built-In Render Pipeline** project in Unity Hub. Use the actual installed patch version rather than a fictional editor pin. Close the editor before staging. Then:

```text
python native/unity/tools/stage_project.py PATH_TO_NEW_UNITY_PROJECT --exports PRIVATE_EXPORT_DIR
```

Open project, inspect Console and imported models. Choose **Skell Online → Build Candidate Arena**. This generates a scene, imported-model prefabs and controllers under `Assets/SkellOnline/Generated` and `Resources`. It never overwrites a previously generated candidate. The scene uses cold moonlight, fog, a stone dais, original graves, twisted trees, mausoleum, arch and warm lanterns. All trials use this single qualification arena for now; there is no claim of six polished Unity regions. The native diagnostic UI is explicitly not Sovereign. Keep it out of release builds. Original HUD port, ordered cinematic playback, boss transition animation, target/camera framing, movement, audio, materials and real engine performance are outstanding.

## Existing authenticated local realm

Use Node 22 with SQLite and the repository's regular server/preview build instructions; no public hosting. Build the WASM and offline preview from root:

```text
python server/build.py zone.wasm
python web/build_expedition.py preview.html
node server/start_local.cjs PRIVATE_TEST_DATA zone.wasm preview.html 8787
```

For a new six-account test realm, set `SKELL_REALM_ACCOUNTS=6` before starting. Use a disposable test database. Preserve any existing realm. From the environment of the Unity editor process set `SKELL_NATIVE_ORIGIN=http://127.0.0.1:8787` and `SKELL_NATIVE_TOKEN` to one private token in the newly provisioned `accounts.json`. Never place tokens in Unity project files, inspector fields, command logs or Git. In a disposable local editor project only, allow local HTTP if Unity blocks it. No remote plaintext endpoints are supported. Stop the realm and remove environment secrets when finished.

Open `GraveyardCandidate.unity` and Play. The diagnostic client polls `/ritual` and sends exact commands, sequences and room/round/target IDs. No local HP, XP or turn mutation, no retries of uncertain commands. An error clears the snapshot until a fresh poll. Create or reuse a Returned, host/join a room, cast, pass, leave. Multiplayer relies on the current server's six-seat support. All client behavior still requires Unity compilation and real Play Mode testing. Other clients can use WebGL against the same test realm.

## Verification gates

Locally executed (not engine tests): source preflight 80 models/41 audio/231 clips/377,156 source triangles; exact Bellkeeper joint-name match and Awaken_Morph; offline staging integrity and corruption/refusal tests; existing real HTTP and adaptive combat tests; new 54-request authenticated HTTP contract test against R75 server; R75 atmosphere and R57 summon regressions; offline packaging test. R75 GitHub CI run 49695468996 passed all four jobs.

```text
python native/unity/tools/test_pipeline.py PATH_TO_R71_ARCHIVE_FOLDER PRIVATE_SOURCE_DIR
node native/unity/tools/test_native_contract.cjs . zone.wasm
```

The staging test intentionally uses synthetic bytes to verify file handling; those are not FBX assets or game evidence. Blender and Unity binaries unavailable here; Blender download host failed DNS. No .blend, FBX conversion, Unity build, Play Mode screenshot, native performance benchmark or asset import/animation equivalence result claimed. Next real gates: convert first batch, inspect all texture/rig/clip imports, render and inspect actual scene, qualify six-account live combat, ordered cinematic timing and boss transformation, port the original Sovereign HUD, then build and profile Windows standalone. Retain source art, previous engine code and server as rollback paths.
