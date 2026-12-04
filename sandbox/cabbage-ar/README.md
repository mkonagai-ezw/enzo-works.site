# Cabbage real-size AR

URL: https://www.enzo-works.com/sandbox/cabbage-ar/

Static WebGL2 / PlayCanvas 2.24.3 viewer with WebXR plane placement, fixed 0.42 m height and a 4 kg real-object label. The current QR opens /sandbox/cabbage-ar/launch.html before the model loads. Previously printed QR codes still reach this HTTPS page. No marker or mesh conversion.

The 346,983-splat SH3 model is 21,265,388 bytes. SHA-256: `5b0b5f1f350be08786b225e75a2488dc7173a6d3346a815b270f2a48c392c8b1`. It is a calibrated, compressed export of the repaired cabbage reconstruction. PlayCanvas's MIT license accompanies its engine.

Android AR requires a supported ARCore/WebXR device and browser. iPhone AR uses Variant Launch's App Clip bridge. The public SDK key and authorised host `www.enzo-works.com` were configured on 2026-12-04 under the Developer plan. The SDK initializes before PlayCanvas and provides a Launch button and share link. Native WebXR availability is checked at runtime. The user has since confirmed iPhone startup and viewing; Android sessions and quantitative device validation remain pending.

Source and detailed reproducible workflow: `sandbox/gaussian-splat-ue/Web/Cabbage/AR/`. Run its `build.mjs --site` from the reconstruction project to refresh this directory. The launch config contains only a public browser SDK key and a target URL; never put private credentials here. Source footage and training data are not included in this public directory.

QA: placement state tests passed; metric transform and 12-view compression comparison passed (mean foreground PSNR 49.49 dB against the uncompressed GS). Local browser rendering and controls checked. On 2026-12-04, the user confirmed iPhone startup and a good viewing experience. Quantitative physical scale/drift/performance checks and Android-device testing remain pending. Public technical log: `/sandbox/cabbage-gs/`.

Safari launch recovery: a static hosted-Launch link remains available independently of SDK/GS loading; browser handoff does not wait for the model. Late SDK initialization events now update the existing UI after timeout and during model loading. This first recovery attempt still stranded Safari users when its native banner did not appear; it is superseded below.

Direct invocation recovery (2026-12-04): the hosted page returns early for Safari and hides all alternative actions. launch.html now offers an explicit Apple App Clip anchor using the SDK event directAppClipUrl. Signed URLs exist only in memory/DOM, are never embedded in QR or saved in source, and are invalidated after 25 minutes (provider default: 30 minutes), including on page restore and click. In Launch Viewer the small page redirects to the existing AR scene; Android redirects to that scene too. Article, QR, share links and Safari preview handoff all use this entry. API issuance, timeout/recovery, expiry and destination tests pass. Actual iPhone invocation remains pending user verification. Official specification: https://launch.variant3d.com/docs/using-the-sdk#direct-app-clip-urls
