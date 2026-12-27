# Cutout

Cutout removes image backgrounds in the browser and exports PNG, JPEG or WebP. A Rust WebAssembly module runs the selected ONNX graph in a dedicated worker. Photo pixels, custom weights and QR frames stay on the device.

## Open the supplied build

- For offline use, open `dist/Cutout.html` in a recent browser. This edition contains the interface, worker, fonts, WebAssembly and U2NetP weights. It works with the computer disconnected.
- To use the exported Next.js application, run `node tools/serve.mjs` with Node.js 24 or later and visit [127.0.0.1:4173](http://127.0.0.1:4173). The read-only file server listens on the loopback interface. Stop it with Ctrl+C. No dependency installation is needed for this copy.
- For a phone, open the offline file in a browser that runs local HTML, or serve the contents of `out/` at the root of an HTTPS site. Some mobile file previewers disable JavaScript. Camera access and checksum validation need a secure browser context.

The source tree in Git excludes generated files. Build them with the commands below after checking out the repository.

## Use the editor

Drop a JPG, PNG or WebP into the frame, paste it or use the file picker. During the first run, the loader reports bytes received for the WASM engine and the weights. Inference and encoding advance the percentage at stage boundaries.

The preview sweeps from the original to the result once the output loads. Select Original or Result to reverse the sweep, even while it is moving. Save the image with the download button or drag the preview into a compatible desktop file manager. Choose another image to continue. The browser releases the old image after a successful replacement or when you close the preview.

Cutout sets no file-size, edge-length or pixel-count quota on photos. The output keeps the decoded source resolution unless you specify another size. Browser decoders, canvases, WebAssembly addressing, device memory and storage still have physical limits. If a device struggles to export, try entering a smaller width. The source must still fit in the decoder. A distinct foreground subject works best. Hair, glass and multiple subjects can need adjustments.

## Motion and keyboard controls

Press Enter or Space on the image picker or the settings button. Escape dismisses Settings and restores focus. On supported browsers the toolbar theme switch reveals the new palette from the button. The settings panel keeps its tabs in place while you change the model, image format or preset.

Turn on reduced motion in the operating system for a static selection indicator and immediate comparisons. Cutout tracks this preference while the page is open. The progress percentage, loading stages, cancellation and download actions remain available.

## General settings

The first launch uses the browser's ordered language preferences. English, Vietnamese, Japanese and Spanish are available. An unsupported preference list falls back to English. Set Language to Automatic to follow future changes. Theme and language changes take effect immediately. The sun or moon in the header shows the active appearance and switches to the opposite theme. Choose System to resume following the operating system.

Standard runs one pass. Detailed averages the original prediction with the aligned prediction from a horizontal reflection. Increase the threshold to remove more background. Lower edge softness for a sharper transition. Invert mask keeps the opposite region. Apply runs the updated settings on the current source image.

## Export settings

| Option | Behavior |
| --- | --- |
| PNG | Lossless, transparent by default. Optional title, author and copyright are embedded as UTF-8 iTXt fields. |
| JPEG | Opaque. Choose the background color and compression quality. |
| WebP | Choose transparency or a solid color and set compression quality. Export requires a WebP encoder in the browser. |
| File name | Use `{name}` for the source stem. Cutout sanitizes the result and adds the extension. |
| Width and height | Leave both blank for original dimensions. One dimension preserves the aspect ratio. Setting both stretches the image to those dimensions. |
| Background | The new mask multiplies the existing alpha. A solid fill is composited behind the subject. |

The browser re-encodes pixels. Cutout does not copy camera EXIF or GPS information. The preview shows the final dimensions and encoded file size. Drag and download use the same file name and MIME type.

## Custom models and arguments

Choose a trusted single-file ONNX model with embedded weights. Cutout has no application-level model size ceiling. The Rust engine uses RTen 0.28.0 with ONNX, contrib and all optional operator groups enabled. A model still needs compatible operators, data types and enough memory to load and run.

Open General, then Advanced model settings. Set the layout, image index and extra inputs **before** choosing a model that requires them. The editor runs a sample tensor during installation. A successful check shows the input dimensions. The browser stores one custom model. To remove it, use the trash icon and Apply.

The image input is a float32 RGB tensor with batch size one. The output is a float32 mask or a selected channel of a score map. Cutout supports rank-four NCHW and NHWC outputs, plus single masks shaped `[1,H,W]` or `[H,W]`. The output spatial dimensions may differ from the input. The following keys are accepted by the JSON editor. All keys are optional.

| Key | Meaning |
| --- | --- |
| `imageIndex`, `outputIndex`, `channel` | Zero-based image tensor, output tensor and mask channel. Each defaults to zero. |
| `inputWidth`, `inputHeight` | Positive values for symbolic spatial dimensions. Defaults are 320. Fixed dimensions come from the graph. |
| `inputLayout`, `outputLayout` | `nchw` by default or `nhwc` for interleaved channels. |
| `bgr` | Set to true to swap red and blue before normalization. |
| `mean`, `std` | Three values each. Select Custom mean / std to compute `(channel / 255 - mean) / std`. Defaults are zero means and unit deviations. Deviations must be positive. |
| `activation` | `minmax` stretches scores over the observed range. `probability` clamps to zero through one. `sigmoid` converts logits before thresholding. |
| `inputs` | An array of extra named model inputs. Give each a unique name, type `f32` or `i32`, shape and flat values in row-major order. A scalar uses `[]` and one value. |

The numeric fields and JSON editor share the same settings. The editor validates argument names, values and tensor sizes. Arguments are data. They do not run scripts or commands.

Try the following configuration with `tests/support/onnx/args.onnx` and RGB [0, 1] normalization. This tiny fixture scales a selected channel for testing. Use the included U2NetP for normal background removal.

```json
{
    "imageIndex": 1,
    "inputLayout": "nhwc",
    "outputIndex": 1,
    "outputLayout": "nhwc",
    "channel": 2,
    "activation": "probability",
    "inputs": [
        { "name": "gain", "type": "f32", "shape": [1], "values": [0.5] },
        { "name": "index", "type": "i32", "shape": [], "values": [0] }
    ]
}
```

The included [U2NetP](https://github.com/xuebinqin/U-2-Net) graph comes from [rembg](https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx). See [model attribution](public/weights/NOTICE.txt) and [license](public/weights/LICENSE.txt).

## Presets and storage

Save, update or remove a named preset. Share it as JSON or a QR image. A QR symbol has finite capacity, so use JSON for long tensor arguments. Import JSON, select a QR image or grant camera access to scan a code. Apply the imported settings to process the current photo again. Older v1 profiles and presets retain their original-size PNG defaults.

Shared presets include the model arguments, export fields, and the custom model's filename and SHA-256 digest when present. Check author, title, copyright and tensor values before sharing. Transfer the ONNX file separately. The recipient selects a matching local file. Theme and language stay personal.

IndexedDB stores settings, presets and the installed model for the current origin. The app does not save photos to IndexedDB. A hosted page and an offline file may use separate storage. Export valuable presets before clearing browser storage or replacing a local HTML file.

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
make large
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
| large | Exercise a large model and a full-resolution photo offline |
| bench | Measure release WebAssembly performance and Chromium frame intervals |
| audit | Check npm and Cargo dependencies |
| clean | Remove build and coverage output |

See [DEVELOPMENT.md](DEVELOPMENT.md) for the module map, model pipeline, limitations and measurements.
