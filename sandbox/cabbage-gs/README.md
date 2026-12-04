# Cabbage GS / AR technical log

Public URL: https://www.enzo-works.com/sandbox/cabbage-gs/

Title: 西条の農家さんから頂いた白菜がデカかったのでARで描画してみる

Static Japanese article with a responsive process diagram, actual GS render, same-camera before/after repair comparison, tool/version table and links/QR to the existing `/sandbox/cabbage-ar/` experience. The article lazily creates an inline viewer iframe only after the user chooses to load 3D. It shares the existing calibrated model and official PlayCanvas renderer with the AR page, and never loads the Variant SDK. Closing the viewer removes the iframe. The AR content URL remains unchanged. The current QR and mobile AR links use /sandbox/cabbage-ar/launch.html, which shows an explicit App Clip button using the SDK's short-lived direct invocation URL. This avoids depending on Safari displaying a native banner. Existing printed QR codes still reach the AR content, whose handoff and fallback link use the same entry. Actual iPhone verification of this recovery is pending.

Evidence: reconstruction project `Web/Cabbage/README.md`, `Web/Cabbage/AR/README.md`, `Saved/Cabbage-AR/calibration.json`, `validation.json`, and the user's iPhone test report on 2026-12-04. User reported successful startup and a good experience; quantitative scale/drift and Android-device checks remain pending. Do not describe this as metrology or universal phone compatibility.

`preview.png` is the existing `Saved/Cabbage-AR/metric-compressed-angle.png` render. `repair.jpg` is the existing same-camera 30,000-step comparison from `Saved/Cabbage-Repair-Verification/30000/reported-angle.jpg`. No generated photography, no source footage, no account/private credentials are included.

Published through the existing ENZO WORKS Vercel/main-branch integration. Homepage Sandbox card links to this article; AR stays a separate top-level page for App Clip / WebXR.

Inline viewer: mouse drag/wheel, touch rotate/pinch, arrow keys and on-screen rotate/zoom/reset controls. Desktop route prioritises inline 3D and a phone QR; iPhone/Android/iPad route prioritises a direct top-level AR link with QR sharing secondary. Device detection uses OS hints, not viewport width alone; a narrow desktop window still shows the PC route. 3D viewing in the iframe does not request camera, microphone or immersive XR permissions. Desktop interaction and a 390px viewport were checked; mobile routing was checked against iPhone/Android/iPad and desktop navigator fixtures. Physical multi-touch testing is pending.

Assembly reveal: shared assembly.js animates actual GS via a WebGL2 work-buffer modifier for 2.2 seconds. Sparse round green/white splats spiral inward, returning to original Gaussian shape and alpha. The modifier is removed and work-buffer updates return to AUTO at completion/cancellation, restoring the original bounds. No asset/SH/physical-scale changes. Starts on model load and each successful AR placement; scan/end cancels; replay buttons provided. Reduced-motion preference skips animation. Controller lifecycle and placement tests pass (6 tests); browser preview/replay/shader compilation and 390px layouts checked. Actual iPhone AR animation performance still requires device testing. The preceding direct App Clip launch fix was confirmed working by the user.
