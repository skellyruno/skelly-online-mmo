"""Build authoritative zone WASM from the same C++ World used in R2."""
import pathlib, subprocess, sys
root=pathlib.Path(__file__).resolve().parents[1]
out=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else root/'build/zone.wasm').resolve()
out.parent.mkdir(parents=True,exist_ok=True)
exports=['__wasm_call_ctors','zone_reset','zone_action','zone_step','zone_state','zone_info','zone_tile','zone_marker']
subprocess.run(['clang++','--target=wasm32','-std=c++17','-O2','-ffreestanding','-fno-exceptions','-fno-rtti','-fno-builtin','-nostdlib','-I'+str(root/'Source/SkellyOnline/Public'),str(root/'server/zone_bridge.cpp'),'-Wl,--no-entry',*['-Wl,--export='+x for x in exports],'-o',str(out)],check=True)
print(out)
