"""Synthetic preflight fixtures; not Unity or Unreal runtime tests."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile
import subprocess

spec = importlib.util.spec_from_file_location('doctor', Path(__file__).resolve().parents[1] / 'tools/engine_doctor.py')
d = importlib.util.module_from_spec(spec)
spec.loader.exec_module(d)

class PreflightTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
    def tearDown(self):
        self.temp.cleanup()
    def test_missing_unity(self):
        self.assertEqual(d.unity_info(self.root)['status'], 'editor_missing')
    def test_version_only_not_runtime(self):
        p = self.root / 'Editor/Unity'
        p.parent.mkdir(); p.write_text('fixture'); p.chmod(0o755)
        with patch.object(d.subprocess, 'run', return_value=subprocess.CompletedProcess([],0,'6000.3.1f1\n','')):
            r=d.unity_info(self.root)
        self.assertEqual(r['status'],'version_probe_passed')
        self.assertFalse(r['license_verified']); self.assertFalse(r['play_mode_verified']); self.assertFalse(r['project_compile_verified'])
    def test_old_version_rejected(self):
        p=self.root/'Unity'; p.write_text('fixture'); p.chmod(0o755)
        with patch.object(d.subprocess,'run',return_value=subprocess.CompletedProcess([],0,'2022.3.1f1','')):
            self.assertEqual(d.unity_info(p)['status'],'version_probe_failed')
    def test_archive_hash_and_metadata(self):
        p=self.root/'editor.zip'
        with zipfile.ZipFile(p,'w') as z: z.writestr('Editor/Unity', 'fixture')
        with self.assertRaises(ValueError): d.unity_archive_info(p, None)
        with self.assertRaises(ValueError): d.unity_archive_info(p, '0'*64)
        r=d.unity_archive_info(p,d.sha256(p))
        self.assertEqual(r['editor_entries'],['Editor/Unity']); self.assertEqual(r['expanded_bytes'],7)
        self.assertFalse(r['project_compile_verified'])
    def test_unreal_metadata_not_execution(self):
        engine=self.root/'Engine'
        (engine/'Build/BatchFiles/Linux').mkdir(parents=True)
        (engine/'Build/Build.version').write_text(json.dumps({'MajorVersion':5,'MinorVersion':5}))
        (engine/'Build/BatchFiles/Linux/Build.sh').touch()
        p=engine/'Binaries/Linux/UnrealEditor';p.parent.mkdir(parents=True);p.touch();p.chmod(0o755)
        r=d.unreal_info(self.root)
        self.assertEqual(r['status'],'files_present_execution_unverified'); self.assertFalse(r['runtime_verified'])
    def test_blender_wrong_archive_refused(self):
        p=self.root/'wrong.tar.xz';p.write_bytes(b'fixture')
        with self.assertRaises(ValueError):d.validate_archive(p)
    def test_blender_wrong_binary_refused(self):
        (self.root/'blender').write_bytes(b'fixture')
        with self.assertRaises(ValueError):d.check_blender(self.root)
if __name__=='__main__': unittest.main(verbosity=2)
