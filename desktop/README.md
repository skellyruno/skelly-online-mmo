# Optional offline desktop playtest

This is an Electron **source launcher**, not a Windows executable or the Unreal game.
Use a separately installed, supported Electron release; no automatic dependency download or installer build is performed. Build the public offline HTML with `python web/build_expedition.py Skelly_Online_R19.html`, then run `electron desktop/main.cjs` from the project root. F11 toggles fullscreen. The local page uses no network or preload bridge. External navigation, popups, permission requests, and HTTP/WebSocket requests are blocked by the launcher. The launcher is not runtime-tested here because Electron is unavailable. Browser preview remains the validated path.
