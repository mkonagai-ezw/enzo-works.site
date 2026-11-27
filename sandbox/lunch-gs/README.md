# Lunch Gaussian Splatting / public tech log

Published path: `https://www.enzo-works.com/sandbox/lunch-gs/`

- `index.html`: Japanese technical article, semantic HTML/CSS flow diagram, opt-in 3D demo.
- `log.js`: creates the viewer iframe only after the reader clicks the load button.
- `log.css`: responsive article and diagram layout.
- `preview.jpg`: screenshot of the actual reconstructed meal, not a generated illustration.
- `viewer.html`: self-contained SuperSplat Viewer, standard SH3 PLY, settings, JS/CSS and third-party notices. 42,087,353 bytes. SHA-256: `5364c31e5c2c411d9037c08295fefdcb68e15385d7d76c9c48548ae39e773de9`.

The article itself does not fetch the 42 MB viewer. The viewer can also be opened separately or downloaded as a single HTML file. It renders through WebGL2. No video comparison is included.

## Model provenance

Own iPhone 12 Pro video, 3840×2160 at 24 fps, approximately 66 seconds. The first 60 seconds were converted from HLG to sRGB using a fixed Hable tone map. Of 480 candidate frames, 180 were selected; COLMAP registered 163. Undistorted training images are 1566×880.

The published model was trained from these photographs with the official Brush v0.3.0 Windows release, 15,000 steps, SH degree 3, seed 42, evaluation split every 8 images (142 train / 21 evaluation). Original full scene: 231,421 Gaussians. Spatial bounds and silhouettes select the 120,500 Gaussians retained in the public meal model.

This is **not** a direct export of the earlier Ref-DGS reflection network. Verified SAM 2.1 silhouettes from Ref-DGS orbit renders assist spatial selection only; they do not supply Brush's training colours. SplatTransform 3.12.0 transforms the coordinates, Gaussian rotations and SH together. The renderer is SuperSplat Viewer 1.44.0 / PlayCanvas Engine 2.24.3, with WebGL2 and high precision rendering enabled.

Original capture, selected photographs, calibrated cameras, models, generation scripts and validation logs are retained separately in the local reconstruction project. They are not deployed with this public article. The viewer's upstream LICENSE and THIRD_PARTY_NOTICES are embedded as JSON in its HTML.

## Maintenance

This is part of the existing buildless ENZO WORKS website. No new dependencies or hosting platform are required. The homepage Sandbox entry points here; the existing main-branch deployment publishes it. If the self-contained viewer changes, update the stated file size, checksum and model counts here and in the article.
