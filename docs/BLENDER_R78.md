# R78 — Blender environment and import qualification

Baseline R77 4476670a3bee821ac2174a90b184612a06c2b2b8; R77 CI passed. Actual Blender 4.5.17 LTS executed. No Unity editor or native game build claimed.

Private development handoff: SkellOnline_R78_Blender_Development_Kit.zip. The 59 hash-verified members include editable Memorial Woodland scene, static GLB/FBX, procedural authoring and verification scripts, and 21 priority FBX exports. Private art and binaries remain outside Git.

The denser Woodland candidate retains all 40 original road tiles and five landmarks; 79 proposed blockers leave 732 connected walkable cells. The authoritative map is unchanged. Both static exports reimported with 89 meshes, 107368 triangles and 360 protected route clearance samples per format (720 passed); physical collision and Unity navmesh are unverified. The preview is an early editable scene, not gameplay or visual acceptance. Chapel is scenic exterior only. Materials, character geometry, lighting, and environment art need further refinement.

The initial real FBX roundtrip revealed animation-name truncation caused by long duplicated armature prefixes on seven rigs. The exporter now shortens transient FBX armature names only after saving the original editable Blender file. Re-exported 21 assets; all 84 clip identities and 187 bone identities across 11 rigs recovered on Blender reimport. Actual FBX staging hashes matched; repeated staging refused overwrites. Pose fidelity and Unity compilation/import remain unverified. Preserve server, WebGL, Sovereign, Unreal fallback and Underground separation.
