---
title: ElectroNext and Tauri
description: Chromium and Node.js in every app, or the system's web view and Rust.
---

[Tauri](https://tauri.app/) takes a different path. It uses the web view that the system already has: WebView2 on Windows, WKWebView on macOS and WebKitGTK on Linux. The part behind the interface is written in Rust. A Next.js interface works in both, as a static export.

| | ElectroNext | Tauri 2 |
| --- | --- | --- |
| Download | Over 100 MB, because Chromium is included | Much smaller, because it is not |
| Rendering | The same Chromium everywhere | Three engines, whose version depends on the user's system |
| Back end | TypeScript on Node.js, with all of npm | Rust, with all of crates.io |
| Limits on the page | Named calls, checked input | Named commands, and permissions per window |
| Mobile | No | iOS and Android |
| Tools you need | Node.js | Node.js, Rust and the system's compilers |

## Choose Tauri when

- the size of the download decides whether people install your app
- you know Rust, or want the back end to be in it
- you also need iOS or Android

## Choose ElectroNext when

- the app must look and behave the same everywhere, and you do not want to test three browser engines
- you rely on recent web features, or on the way Chromium handles video, printing or WebGPU
- your team writes TypeScript, and the back end needs packages from npm

*Checked on 23 December 2026 against the documentation of Tauri 2.*
