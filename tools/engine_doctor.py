#!/usr/bin/env python3
"""Offline engine recovery and preflight. No downloads, no license bypass, no overwrites."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import tarfile
import tempfile
import zipfile

BLENDER_ARCHIVE = 'blender-4.5.17-linux-x64.tar.xz'
BLENDER_DIR = BLENDER_ARCHIVE.removesuffix('.tar.xz')
ARCHIVE_SHA256 = 'b7d09d1aa7c346fed1e56390e815dbf1589d47324734fbad9e2007fe75ca0b8d'
ARCHIVE_BYTES = 377826816
BLENDER_SHA256 = 'ea081285213e5e608131885fb35d2c5dbf986e7b1ed51c463f466639045a1355'
SMOKE_TOKEN = 'SKELL_BLENDER_RUNTIME_OK'
GIB = 1024 ** 3


def sha256(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def validate_archive(path):
    path = Path(path)
    if path.stat().st_size != ARCHIVE_BYTES or sha256(path) != ARCHIVE_SHA256:
        raise ValueError('Blender archive does not match the recovered checkpoint')


def check_blender(root):
    binary = Path(root) / 'blender'
    if not binary.is_file() or sha256(binary) != BLENDER_SHA256:
        raise ValueError('Blender executable missing or differs from pinned Linux build')
    cmd = [str(binary.resolve()), '--background', '--factory-startup', '--python-exit-code', '9', '--python-expr',
           "import bpy; assert bpy.app.version == (4,5,17); bpy.ops.mesh.primitive_cube_add(); assert len(bpy.context.object.data.vertices)==8; print('" + SMOKE_TOKEN + "')"]
    run = subprocess.run(cmd, capture_output=True, text=True, timeout=90, check=True)
    if SMOKE_TOKEN not in run.stdout.splitlines():
        raise RuntimeError('Blender did not emit runtime smoke-test marker')
    return {'status': 'runtime_verified', 'version': '4.5.17 LTS', 'path': str(binary.resolve()), 'binary_sha256': BLENDER_SHA256}


def restore_blender(archive, cache):
    """Validate trusted archive, use staged extraction, and never replace an existing directory."""
    if platform.system() != 'Linux' or platform.machine() not in ('x86_64', 'AMD64'):
        raise RuntimeError('Pinned Blender archive is Linux x86_64 only')
    cache = Path(cache).resolve()
    cache.mkdir(parents=True, exist_ok=True)
    root = cache / BLENDER_DIR
    if root.exists() or root.is_symlink():
        return check_blender(root)
    validate_archive(archive)
    # The recovered archive expands to about 1.2 GiB. Allow extra working room.
    if shutil.disk_usage(cache).free < 2 * GIB:
        raise RuntimeError('At least 2 GiB free required for staged Blender extraction')
    with tempfile.TemporaryDirectory(prefix='.blender-stage-', dir=cache) as temporary:
        stage = Path(temporary)
        with tarfile.open(archive, 'r:xz') as bundle:
            # The data filter rejects traversal, unsafe links and special devices.
            bundle.extractall(stage, filter='data')
        candidate = stage / BLENDER_DIR
        check_blender(candidate)
        # An atomic rename on the same filesystem; never overwrite a directory.
        # A concurrent process may have published the same cache first.
        if root.exists() or root.is_symlink():
            return check_blender(root)
        try:
            candidate.rename(root)
        except OSError:
            if not root.exists():
                raise
        return check_blender(root)


def unreal_archive_info(path):
    """Metadata-only sizing; does not certify origin, integrity, or install an editor."""
    path = Path(path)
    with zipfile.ZipFile(path) as archive:
        entries = archive.infolist()
        editors = [i.filename for i in entries if i.filename.rstrip('/').endswith('Engine/Binaries/Linux/UnrealEditor')]
        return {'status': 'archive_preflight_only', 'path': str(path), 'compressed_bytes': path.stat().st_size,
                'expanded_bytes': sum(i.file_size for i in entries), 'editor_entries': editors,
                'free_bytes': shutil.disk_usage(path.parent).free,
                'needs_authenticity_verification': True}


def unreal_info(root):
    if root is None:
        return {'status': 'editor_missing', 'note': 'Supply an authorized installed Unreal Engine 5 root via --unreal-root or UE_ROOT.'}
    root = Path(root).resolve()
    engine = root / 'Engine'
    editor = engine / ('Binaries/Win64/UnrealEditor.exe' if os.name == 'nt' else 'Binaries/Linux/UnrealEditor')
    version_file = engine / 'Build/Build.version'
    build_script = engine / ('Build/BatchFiles/Build.bat' if os.name == 'nt' else 'Build/BatchFiles/Linux/Build.sh')
    version = json.loads(version_file.read_text()) if version_file.is_file() else {}
    major = version.get('MajorVersion')
    executable = editor.is_file() and (os.name == 'nt' or os.access(editor, os.X_OK))
    ready = executable and build_script.is_file() and major == 5
    return {'status': 'files_present_execution_unverified' if ready else 'incomplete_or_wrong_version',
            'root': str(root), 'editor_executable': executable, 'build_script_present': build_script.is_file(),
            'version': {k: version.get(k) for k in ('MajorVersion', 'MinorVersion', 'PatchVersion', 'Changelist')},
            'runtime_verified': False, 'visual_verified': False}


def unity_info(root):
    """Check a locally installed editor, not license activation or project compilation."""
    candidates = []
    if root is not None:
        p = Path(root).expanduser()
        candidates = [p] if p.is_file() else [p / 'Editor' / 'Unity', p / 'Unity', p / 'Editor' / 'Unity.exe']
    else:
        exe = shutil.which('Unity')
        if exe:
            candidates.append(Path(exe))
        for base in (Path.home() / 'Unity/Hub/Editor', Path('/opt/unity/Hub/Editor'), Path('/opt/Unity/Hub/Editor')):
            if base.is_dir():
                candidates.extend(sorted(base.glob('*/Editor/Unity'), reverse=True))
    for binary in candidates:
        if not binary.is_file() or (os.name != 'nt' and not os.access(binary, os.X_OK)):
            continue
        run = subprocess.run([str(binary.resolve()), '-version'], capture_output=True, text=True, timeout=30)
        match = re.search(r'(?<![0-9])6000\.[0-9]+\.[0-9]+[abfp][0-9]+', run.stdout + '\n' + run.stderr)
        if run.returncode == 0 and match:
            return {'status': 'version_probe_passed', 'path': str(binary.resolve()), 'version': match.group(),
                    'project_compile_verified': False, 'license_verified': False, 'play_mode_verified': False}
        return {'status': 'version_probe_failed', 'path': str(binary.resolve()), 'returncode': run.returncode,
                'project_compile_verified': False, 'license_verified': False, 'play_mode_verified': False}
    return {'status': 'editor_missing', 'note': 'Supply an authorized Unity 6 installation via --unity-root or UNITY_ROOT.'}


def unity_archive_info(path, expected_sha256):
    """Validate exact owner-provided official archive; never install or activate it implicitly."""
    path = Path(path)
    if not expected_sha256 or not re.fullmatch(r'[a-fA-F0-9]{64}', expected_sha256):
        raise ValueError('Unity archive needs an independently recorded SHA-256')
    if sha256(path) != expected_sha256.lower():
        raise ValueError('Unity archive hash mismatch')
    # Do not expand untrusted archives during metadata inspection.
    if zipfile.is_zipfile(path):
        with zipfile.ZipFile(path) as bundle:
            entries = [(i.filename, i.file_size) for i in bundle.infolist()]
    else:
        with tarfile.open(path, 'r:*') as bundle:
            entries = [(i.name, i.size) for i in bundle if i.isfile()]
    editors = [name for name, _ in entries if name.rstrip('/').endswith(('Editor/Unity', 'Editor/Unity.exe')) or name in ('Unity','Unity.exe')]
    expanded = sum(size for _, size in entries)
    free = shutil.disk_usage(path.parent).free
    return {'status': 'archive_hash_verified_preflight_only', 'editor_entries': editors, 'expanded_bytes': expanded,
            'free_bytes': free, 'space_for_expansion': free > expanded + 4 * GIB,
            'authenticity_note': 'Verify official origin independently; hash equality alone does not establish provenance.',
            'project_compile_verified': False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, default=Path(os.environ.get('SKELL_ENGINE_CACHE', Path.home() / '.cache/skelly/engines')))
    parser.add_argument('--blender-root', type=Path, default=os.environ.get('SKELL_BLENDER_ROOT'))
    parser.add_argument('--blender-archive', type=Path)
    parser.add_argument('--unreal-root', type=Path, default=os.environ.get('UE_ROOT'))
    parser.add_argument('--unreal-archive', type=Path)
    parser.add_argument('--require-unreal', action='store_true')
    parser.add_argument('--unity-root', type=Path, default=os.environ.get('UNITY_ROOT'))
    parser.add_argument('--unity-archive', type=Path)
    parser.add_argument('--unity-archive-sha256')
    parser.add_argument('--require-unity', action='store_true')
    args = parser.parse_args()
    report = {'platform': platform.platform(), 'machine': platform.machine(), 'blender': {}, 'unreal': {}, 'unity': {}}
    try:
        if args.blender_root:
            report['blender'] = check_blender(args.blender_root)
        elif (args.cache / BLENDER_DIR).exists():
            report['blender'] = check_blender(args.cache / BLENDER_DIR)
        elif args.blender_archive:
            report['blender'] = restore_blender(args.blender_archive, args.cache)
        else:
            report['blender'] = {'status': 'archive_missing', 'expected': BLENDER_ARCHIVE, 'sha256': ARCHIVE_SHA256}
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError, tarfile.TarError) as exc:
        report['blender'] = {'status': 'failed', 'error': str(exc)}
    try:
        report['unreal'] = unreal_info(args.unreal_root)
        if args.unreal_archive:
            report['unreal_archive'] = unreal_archive_info(args.unreal_archive)
    except (OSError, ValueError, zipfile.BadZipFile) as exc:
        report['unreal'] = {'status': 'failed', 'error': str(exc)}
    try:
        report['unity'] = unity_info(args.unity_root)
        if args.unity_archive:
            report['unity_archive'] = unity_archive_info(args.unity_archive, args.unity_archive_sha256)
    except (OSError, ValueError, tarfile.TarError, zipfile.BadZipFile, subprocess.SubprocessError) as exc:
        report['unity'] = {'status': 'failed', 'error': str(exc)}
    print(json.dumps(report, indent=2))
    return int(report['blender']['status'] != 'runtime_verified' or
               (args.require_unreal and report['unreal']['status'] != 'files_present_execution_unverified') or
               (args.require_unity and report['unity']['status'] != 'version_probe_passed'))


if __name__ == '__main__':
    raise SystemExit(main())
