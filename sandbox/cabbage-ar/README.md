# Cabbage real-size AR

URL: https://www.enzo-works.com/sandbox/cabbage-ar/

Static WebGL2 / PlayCanvas 2.24.3 viewer with WebXR plane placement, fixed 0.42 m height and a 4 kg real-object label. The QR opens this HTTPS page. No marker or mesh conversion.

The 346,983-splat SH3 model is 21,265,388 bytes. SHA-256: `5b0b5f1f350be08786b225e75a2488dc7173a6d3346a815b270f2a48c392c8b1`. It is a calibrated, compressed export of the repaired cabbage reconstruction. PlayCanvas's MIT license accompanies its engine.

Android AR requires a supported ARCore/WebXR device and browser. iPhone AR requires Variant Launch's App Clip bridge. The initial release has an empty public SDK key and truthfully shows iPhone AR as pending; native WebXR availability is checked at runtime. Do not claim physical-device validation until completed.

Source and detailed reproducible workflow: `sandbox/gaussian-splat-ue/Web/Cabbage/AR/`. Run its `build.mjs --site` from the reconstruction project to refresh this directory. The launch config contains only a public browser SDK key and a target URL; never put private credentials here. Source footage and training data are not included in this public directory.

QA: placement state tests passed; metric transform and 12-view compression comparison passed (mean foreground PSNR 49.49 dB against the uncompressed GS). Local browser rendering and controls checked. Physical scale, tracking and GS performance in Android AR / iPhone App Clip still require real phones.
