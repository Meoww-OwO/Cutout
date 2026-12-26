# Cutout

Cutout turns a JPG, PNG or WebP into a transparent PNG in the browser. The interface is in Vietnamese. A Rust WebAssembly module runs the selected ONNX graph in a dedicated worker. Photo pixels, custom weights and QR frames stay on the device.

## Open the supplied build

- For offline use, open `dist/Cutout.html` in a recent browser. This edition contains the interface, worker, fonts, WebAssembly and U2NetP weights. It works with the computer disconnected.
- To use the exported Next.js application, run `node tools/serve.mjs` with Node.js 24 or later and visit [127.0.0.1:4173](http://127.0.0.1:4173). The read-only file server listens on the loopback interface. Stop it with Ctrl+C. No dependency installation is needed for this copy.
- For a phone, open the offline file in a browser that runs local HTML, or serve the contents of `out/` at the root of an HTTPS site. Some mobile file previewers disable JavaScript. Camera access and checksum validation need a secure browser context.

The source tree in Git excludes generated files. Build them with the commands below after checking out the repository.

## Use the editor

Select a file, drop it into the frame or paste an image. The first job displays progress for the engine, weights, inference and PNG encoding. The percentage follows bytes received during transfer and completed stages during inference.

Compare the original with the cutout. Download the PNG or drag it into a compatible desktop file manager. Drag-out support varies by browser and operating system. Pick a replacement to keep working, or close the preview to return to the drop area.

The editor accepts up to 32 MiB per photo, 16,777,216 pixels and 8,192 pixels per edge. PNG output retains the decoded source dimensions and multiplies the existing alpha channel by the new mask. U2NetP works best with a distinct foreground subject. Hair, glass and multiple subjects can need adjustments.

## Settings

- Select the system theme, light theme or dark theme.
- Standard quality uses a single pass. Fine quality averages predictions for the original image and a horizontal reflection. Both use the original resolution for export.
- Increase the threshold to remove more background. Lower softness to sharpen the transition. Invert keeps the opposite region.
- Select a trusted local ONNX file to replace U2NetP. The editor checks its graph and runs a test input. The browser retains one installed custom model. Remove it in settings and apply to clear it.
- Save named presets, update one by reusing its name or remove it from the list. Download JSON or a QR image. Import JSON, choose a QR image or grant camera access to scan a code. Apply the settings to process the current photo again.
- Shared presets contain parameters and, for custom models, a filename and SHA-256 digest. Transfer the ONNX file separately. A recipient can select the matching file on their device.

Settings, presets and the installed model use the browser's IndexedDB for the current origin. The offline file and a hosted site can have separate storage. Private browsing or cleared site data can remove settings. Export presets you want to keep. The application does not save source images to IndexedDB.

## Model contract

Use a single-file ONNX model with embedded weights and operators supported by RTen 0.28.0. The input must be one float32 RGB tensor in NCHW order, shaped [1, 3, H, W]. The first output must be a float32 foreground mask shaped [1, 1, H, W]. The engine uses 320 for symbolic spatial axes and accepts fixed axes from 1 through 1024. The model file limit is 128 MiB. Large graphs can exceed browser memory limits even if the file fits.

Choose ImageNet normalization, RGB from 0 to 1 or RGB from -1 to 1. Mask scores are stretched across their observed range. The included [U2NetP](https://github.com/xuebinqin/U-2-Net) graph comes from [rembg](https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx). See [model attribution](public/weights/NOTICE.txt) and [license](public/weights/LICENSE.txt).

## Build from source

Install Node.js 24+, npm, Rust 1.94+ through rustup and GNU Make. The tested Rust version is 1.101.0. Use WSL for the Make targets on Windows. The npm commands also work in a native terminal with Rust on PATH.

```sh
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.131 --locked
make
make serve
```

For an npm build run `npm install`, `npm run build` and `npm start`. Make creates .env from .env.example when needed. The only setting disables Next.js build telemetry. There are no API keys or model download steps.

The export loads `/runtime/cutout.wasm` and `/weights/u2netp.onnx` separately. Preserve their filenames and use the correct application/wasm MIME type. The portable edition packages copies of the two assets inside one HTML file.

## Verification

```sh
npx playwright install chromium --only-shell
rustup component add clippy llvm-tools-preview
cargo install cargo-llvm-cov --version 0.9.4 --locked
cargo install cargo-audit --version 0.23.0 --locked
make test
make coverage
make stress
make bench
make audit
```

Set CHROMIUM_PATH to an installed Chromium executable to use it instead of Playwright's browser. Pass SEED to replay a stress or browser run.

| Make target | Purpose |
| --- | --- |
| build | Compile the release engine, generate bindings and build both editions |
| dev | Start Next.js with worker diagnostics |
| serve | Serve the existing static export on this computer |
| arch | Run Clippy, TypeScript and the dependency rules |
| test | Build and run native, browser, fault and end-to-end tests |
| coverage | Check Rust region coverage and browser condition coverage |
| stress | Run 10,000 seeded parser, mask and orientation cases |
| bench | Measure release WebAssembly performance |
| audit | Check npm and Cargo dependencies |
| clean | Remove build and coverage output |

See [DEVELOPMENT.md](DEVELOPMENT.md) for the module map, model pipeline, limitations and measurements.
