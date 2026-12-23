# Windows desktop launcher

This folder contains the source for the Windows desktop wrapper of 时迹. It builds a single windowed .NET Framework executable including the web app's static resources and the supplied icon. Install Microsoft Edge and use the normal browser profile for local persistence. The launcher does not need an installer, a service, administrator rights or additional login items.

## Build

Use Windows 10/11 with the .NET Framework 4.8 compiler and PowerShell 7, with the web assets in the sibling `timebook/` directory. For a web repository with these files under `windows/`, use the second invocation.

```powershell
./Build-Desktop.ps1
./windows/Build-Desktop.ps1 -Web . -Destination ./dist -Archive ./dist/Shiji-Windows.zip
```

`-DesktopShortcut` optionally adds a shortcut on the current user's actual desktop. Existing shortcuts pointing elsewhere are preserved. `-Scratch` selects a separate build directory. Only build in a trusted folder. Do not publish generated binaries, staging folders or personal exports as web resources.

## Runtime

- The process listens exclusively on IPv4 loopback 127.0.0.1:17377. Static resources are read from the assembly, never from the working directory. The listener rejects other Host headers and any method other than GET and HEAD.
- A local-only script sends an empty heartbeat every 30 seconds while the page is active. There is no app-data endpoint. The listener automatically ends after three minutes with no requests. The app uses the same local site origin when deployed to other folders.
- A second launch probes for the same bundle before opening another Edge app window. The executable does not create a temporary browser profile. It does not itself store any personal records.
- `--probe` checks for the exact bundled version without opening a window. `--serve` hosts the local UI without launching Edge. These switches are intended for packaging tests only.
- The desktop launcher is not digitally signed. Use the source to compile a trusted local executable if required. Pairing and backup are handled by the web app.

Use the same MIT license as the web app. Third-party client library notices are included alongside the executable in the portable ZIP file.
