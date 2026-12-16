# Engine recovery — R77

Owner direction: use Blender for art and choose Unity 6 LTS first when Unreal 5 cannot be obtained/run practically. Keep the Unreal candidate, WebGL, Sovereign visual design and authoritative server intact. Do not fork gameplay rules by engine. This is a toolchain recovery milestone, not a native gameplay release.

## Blender (verified Linux x86_64 recovery)
Recover the existing private Library artifact `blender-4.5.17-linux-x64.tar.xz`, file ID `file_000000000cfc81f58dd2cdbc981239f3`. Size 377826816 bytes; recovered-copy SHA256 `b7d09d1aa7c346fed1e56390e815dbf1589d47324734fbad9e2007fe75ca0b8d`. This is the hash of the previously executed recovered copy, not an independent vendor signature. Do not add the archive or its binaries to Git.

```sh
python tools/engine_doctor.py --blender-archive /path/to/blender-4.5.17-linux-x64.tar.xz
# Later sessions reuse the same verified cache:
python tools/engine_doctor.py
```
Default cache `~/.cache/skelly/engines`; override with `SKELL_ENGINE_CACHE` or `--cache`. An already installed matching binary may be supplied via `--blender-root`. Python 3.12+ is required for safe tar extraction; Linux x86_64 only for this pinned build. A successful report requires matching executable SHA256, actual background execution, exact version and creation of an eight-vertex cube through bpy. Restore is staged, hash-checked and refuses replacement. Use the reported executable in the existing `native/unity/tools/export_batch.py --blender ...` workflow. Preserve R71 asset shards and original GLBs.

## Unity (editor unavailable; first native target to qualify)
Official download archive: https://unity.com/releases/editor/archive . Obtain a supported Unity 6 LTS Linux x86_64 installation/installer from Unity, or recover an authorized previously cached copy. Keep installation files privately in Library/Drive if terms and storage allow; no credentials, activation files, editor binaries or private art in public Git. Record exact version, archive SHA256, source URL and platform; use a valid license under Unity's terms. Do not treat a copied activation as authorization. Linux download host DNS resolution failed here; searches of Library, Drive and prior work did not recover a verified Unity installation. Current host is Debian 13 x86_64, ~5.8 GiB RAM and ~26 GiB disk free before further engine installation; actual editor compatibility and headless performance need testing. Do not change system DNS or core libraries to force a build.

```sh
python tools/engine_doctor.py --unity-root /path/to/installed/editor --require-unity
python tools/engine_doctor.py --unity-archive /path/to/installer.tar.xz --unity-archive-sha256 EXACT_RECORDED_SHA256
```
Unity archive check is metadata/hash/space preflight only; it does not extract or install. The editor `-version` probe is not license, compilation or Play Mode verification. Run actual R76 project setup, import, compile, scene generation and live authenticated combat using the instructions in `native/unity/README.md`. Do not mark it as working before those gates. Keep generated assets outside public source control. Pin the actual editor version after acquisition, not an invented install.

## Unreal (preserved)
The existing `SkellyOnline.uproject` and source remain untouched. Current connector has no access to Epic's source repository. No executable was located in Drive/Library. A future legitimate installed engine can be checked with `--unreal-root /path/to/UE5`; `--unreal-archive` inspects compressed/expanded size, not provenance. No editor execution is implied. Do not pursue large source builds at the expense of the existing game.

## Verification
- Clean Blender extraction completed and the restored cache ran the actual bpy smoke check. Repeated invocation verified pinned executable and version without re-extraction.
- Seven synthetic unit tests passed: missing editor, Unity version distinction, wrong version rejection, archive hash verification, Unreal metadata-only status, invalid Blender archive and binary refusal.
- `--require-unity` exited 1 because the editor is missing. No Unity or Unreal compilation, play mode or screenshot claimed.
- No new game images generated. No game rules or assets modified in this milestone.
