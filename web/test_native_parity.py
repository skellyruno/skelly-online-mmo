"""Compare all exported gameplay state after every recorded WASM action with native C++."""
import ctypes, json, pathlib, sys
lib=ctypes.CDLL(str(pathlib.Path(sys.argv[1]).resolve()))
trace=json.loads(pathlib.Path(sys.argv[2]).read_text())
lib.act.argtypes=[ctypes.c_int,ctypes.c_int]
lib.state.argtypes=[ctypes.c_int]
lib.act.restype=lib.state.restype=ctypes.c_int
lib.reset.restype=None
lib.reset()
for i, row in enumerate(trace):
    result=lib.act(row['a'],row['n'])
    state=[lib.state(k) for k in range(20)]
    if result!=row['result'] or state!=row['state']:
        raise AssertionError(f'action {i}: {(result,state)} != {(row["result"],row["state"])}')
print(f'Native/WASM parity: {len(trace)} actions, {len(trace)*21} result/state values matched.')
