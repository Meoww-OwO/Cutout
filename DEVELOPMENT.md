# Development

## Data flow

The Next.js App Router exports static files at build time. The portable target renders the same React workspace using a local document and a Blob worker. The browser starts a dedicated worker per operation. Terminating it releases the graph, bitmap and WebAssembly linear memory.

```mermaid
flowchart TD
    A[Static page or portable HTML] --> B[Workspace]
    B --> C[Settings panel]
    C --> D[Validated preset]
    D --> E[IndexedDB]
    D --> F[JSON or QR]
    B --> G[Job with local File objects]
    G --> H[Dedicated worker]
    I[WASM bytes] --> H
    J[Bundled or selected ONNX] --> H
    H --> K[RTen in Rust]
    K --> L[Foreground mask]
    L --> M[Original bitmap and mask]
    M --> N[PNG, JPEG or WebP blob]
    N --> B
```

## Module map

The application shell coordinates the editor and preferences. Browser adapters depend on pure rules. The worker and offline entry points wire their own dependencies. The Rust crate has no I/O. The dependency rules reject cycles, upward imports and direct imports between sibling features.

| Path | Responsibility | Dependencies | Extend here for |
| --- | --- | --- | --- |
| app | Static page, metadata, icon, responsive styles | studio and generated site paths | Next.js routing or global styles |
| studio/workspace.tsx | One editor state, modal lifecycle, clipboard and object URLs | studio features, browser and core | New editor actions |
| studio/photo/upload | Picker and drag target | shared controls | Input gestures |
| studio/photo/export | Original comparison, encoded file link and drag payload | core and shared controls | Output interactions |
| studio/preferences/dialog | Draft configuration and model inspection | preferences views, browser, core | Settings coordination |
| studio/preferences/adjustments | General and export controls, typed arguments and a JSON editor | browser, core and shared views | Model parameters |
| studio/preferences/sharing | Named presets, file controls, camera lifecycle | browser, core and shared views | Preset interactions |
| studio/shared/controls | Header and loading indicators | shared language, browser protocol and core | Shared visual behavior |
| studio/shared/language | English, Vietnamese, Japanese and Spanish labels, locale and theme resolution | core settings and React | Copy changes |
| browser/photo/task | Worker ownership, progress types and cancellation | core and Worker API | New worker messages |
| browser/photo/loading | Bounded streaming, byte counts and integrity | task protocol and shared hash adapter | Resource transport |
| browser/photo/inference | RTen bindings, bitmap sampling, compositing and PNG iTXt chunks | generated bindings, loading, task and core | Image codecs or inference flow |
| browser/preferences/storage | Checksummed profile and model in one transaction | core, hash adapter and idb-keyval | Local persistence |
| browser/preferences/sharing | JSON, QR encoding, image and video frame sampling | core, jsQR and qrcode | New sharing formats |
| browser/shared/integrity | SHA-256 via Web Crypto | browser secure context | Resource checks |
| core/photo/input | MIME, dimension, resizing and filename rules | platform file types | Supported formats |
| core/preferences/preset | Profile migration, typed tensor arguments, output and preset validation | Zod | Schema revisions and ranges |
| engine/src/segment/graph.rs | Model loading, axis validation and named tensor inputs | RTen, pixels and output | Additional compatible tensor layouts |
| engine/src/segment/pixels.rs | Planar or interleaved normalization, channel order and horizontal reflection | segment constants | Normalization modes |
| engine/src/segment/output.rs | Mask layout, dimensions and channel extraction | RTen and rten-tensor | Additional score maps |
| engine/src/segment/matte.rs | Prediction averaging, score normalization and opacity | segment constants | Mask transfer functions |
| entry | Worker message loop and portable page bootstrap | browser and studio | New launch targets |
| public/weights | U2NetP, attribution and license | upstream ONNX export | Default model changes |
| tools | Build bindings and manifests, package the offline edition, serve the static export, enforce coverage | Node, Cargo, esbuild and Istanbul | Build or QA automation |
| tests | Unit, fault, stress, browser, end-to-end and benchmark suites | application and fixtures | Regression cases |

The generated outputs are `dist/`, `public/runtime/`, `.next/` and `out/`. The compiler generates the WebAssembly bindings. The asset builder computes byte lengths and SHA-256 digests. The exported site requests content-versioned resources separately. The portable build replaces these URLs with embedded resources and disallows HTTP connections through its content security policy.

## Motion and accessibility

Both editions include app/motion.css. The engine and model run independently of each transition. The drop target moves its dashed border only during a drag. The progress meter follows the worker percentage, with a native progress element for assistive technology. Animate UI [Sliding Number](https://animate-ui.com/docs/primitives/animate-ui/sliding-number) rolls the visual digits. The scanner illustrates activity during inference.

The result stays in one draggable image. A clipped, pointer-transparent layer displays the original until the result loads. The boundary and the clip share a 540 ms easing curve, so repeated comparisons reverse from the current position. The export link always points at the encoded result.

Animate UI [Highlight](https://animate-ui.com/docs/primitives/animate-ui/highlight) follows the active tab, theme, quality or format. A fixed panel height within the viewport keeps the controls at the same position across tabs. Only the active view mounts, so switching views releases an open scanner. Dismissal makes the dialog inert and waits for its own animations to settle. Camera and model checks skip the exit transition. Applying a draft closes the panel after the storage operation completes.

The toolbar uses a circular View Transition when supported. Its update reads the current theme even if an earlier reveal was interrupted. The root palette and toolbar icon update together. Settings and system changes update the theme directly. The OS reduced-motion preference disables spatial effects and continuous decoration. Native controls, focus and progress remain usable. The UI libraries and their license texts ship locally.

## Settings and compatibility

The workspace owns the preferred language and theme. It resolves browser language preferences in order and listens to languagechange and the dark-mode media query. The root color tokens, toolbar icon and active dictionary update together. The system control remains selected while the icon follows the effective theme. Closing the dialog retains these choices. Model and output changes are drafts until Apply.

The v1 schema supplies defaults for older profiles and presets. The advanced panel keeps incomplete JSON visible for editing. The last valid object feeds the structured controls. Invalid text disables inspection, tab changes and Apply. Validation checks field names, finite values, scalar and vector sizes, positive standard deviations and integer ranges. RTen resolves additional input names against the selected graph. The worker uses the same arguments during inspection and image processing.

The output path resizes once at composition. A single target dimension preserves the source aspect ratio. The encoder reports an error if the browser changes the requested MIME type. PNG metadata inserts uncompressed iTXt chunks after IHDR. Each CRC covers the chunk type and data. Slices retain the rest of the browser's PNG unchanged.

## Inference and memory

The worker validates the decoded dimensions, resizes the bitmap to the network tensor and sends one contiguous RGBA buffer to Rust. ImageNet preprocessing divides by the largest RGB value in the sample, floored at one, and applies channel means and standard deviations. A second pass in fine mode reflects the input and maps its prediction back to the original orientation before averaging.

The engine extracts the requested float plane and records its dimensions. Each pass uses the output width to undo a reflection. Min-max normalization preserves constant scores. Probability and sigmoid modes skip range stretching. Non-finite scores produce an error. The threshold controls the halfway point of the opacity ramp. Softness controls its width, floored at one percentage point. The browser scales the mask and uses destination-in compositing. The output alpha is the product of the original alpha and the mask. Inversion runs before composition.

A 4096 by 4096 RGBA surface occupies 64 MiB. A bitmap and an export surface can coexist with the model and its intermediate tensors. The wasm32 module needs SIMD. The build uses the runtime memory maximum. Graph dimensions must fit addressable slices and selected files must fit typed arrays. Canvas dimensions must survive browser allocation without truncation. A hostile or extremely large graph might exhaust memory or stop a browser process. Use trusted weights. A worker improves cancellation and memory lifetime but cannot guarantee recovery after process termination.

## Failure handling

- Built-in binary assets must match their generated length and digest. The loader checks each chunk before copying it. Static resource requests time out after 90 seconds. Local inference has no wall-clock cutoff. Cancellation terminates the worker. A new attempt starts with a fresh instance.
- The editor retains the prior output while a replacement job runs. On errors or cancellation it can return to that preview. It revokes old object URLs after replacement, dismissal or unmount.
- A custom graph must load and execute on a sample tensor before installation. Each use compares the actual weight digest with the active model reference. The worker stops on a mismatch.
- The browser holds one profile and the installed model in a single IndexedDB record. Writes are queued. The panel waits for a completed write before closing. A checksum mismatch or schema failure causes the editor to use defaults and display a warning. Quota errors leave the current settings in memory.
- The QR reader accepts only versioned JSON. It does not navigate to decoded addresses. No camera access is requested until the user selects scanning. Camera tracks stop when the scan ends or the panel closes.
- Browser storage mediates filesystem operations. The app cannot issue fsync, test physical media, guarantee permanent storage, detect all faulty RAM or intercept every browser allocation. Direct filesystem journals, SQL, socket pools and server-side credential management do not apply to the editor. The provided server reads static files on loopback and rejects requests other than GET and HEAD.

## Testing

Run `make test` from the repository root. The unit tests cover graph geometry, reflection, color transforms, matte values, filename rules, presets and transfer checks. Small test graphs in tests/support/onnx exercise malformed ranks, inputs, output shapes and failed operations. The real U2NetP runs from the release WASM binary on a synthetic foreground.

The deterministic fault tests cover all interruption positions in a five-byte stream, surplus bytes, truncation, bit flips, rejected transactions, corrupt profiles and a Rust capacity overflow. Browser tests simulate missing canvas contexts, permission failures, late camera grants, worker crashes, cancellation, slow storage, invalid arguments and encoder fallback. They run in Chromium through Vitest. Real power loss, a physical camera and OS-level file-manager drops are outside the automated suite.

The end-to-end test uses Playwright with the exported Next.js app at 1440 by 900 and the offline HTML at 375 by 812. It checks downloaded PNG pixels and dimensions, JPEG and WebP signatures, drag MIME types, UTF-8 PNG metadata, QR and JSON round trips, theme persistence, system changes, all four languages, a multi-input ONNX graph and reload. The test records network requests. The hosted run permits only GETs to its own loopback origin. The offline run expects zero HTTP requests. The narrow viewport simulates a mobile layout on desktop Chromium.

The motion cases switch reduced motion during a drag, check rapid changes against the actual marker and button bounds, reverse the comparison and verify focus restoration. Component tests interrupt a theme change and cancel an active dialog exit. Failed animations must not prevent the next action.

Run `make stress` to exercise 10,000 generated inputs. This checks truncated and invalid JSON, round trips, mask lengths, non-finite predictions and reflection invariants. Set SEED to replay a failure. The stress cases supplement deterministic tests.

Run `make large` on a host with enough free memory for several simultaneous buffers. The offline worker processed a 33,875,069-byte PNG at 8400 by 2010 and a 134,217,864-byte ONNX with an input height of 1025. The fixture uses trailing photo padding and a large ONNX document string. It verifies transport, dimensions, model loading and encoding beyond the former limits. It does not predict the memory needed for a graph with that many bytes of learned parameters.

### Condition coverage

Run `make coverage`. The instrumented product scope is the Rust segmentation crate and the application TypeScript in app, studio, core, browser and entry. Generated bindings, dependencies, CSS, build scripts and test code are outside these product metrics.

Vitest 5.1.2 runs the Istanbul instrumenter 2.2.0 with MC/DC enabled. The coverage gate checks every reported statement, line, function, branch and independent condition. Cargo LLVM cov 0.9.4 on stable Rust 1.101.0 checks lines, functions and regions at 100 percent. Stable Rust did not emit native MC/DC counters in this build. The Rust compound decisions are checked by the following independent cases.

| Decision | Passing case | Independent failing cases |
| --- | --- | --- |
| Image tensor | Batch one, three channels, positive spatial axes | Change batch, channel count, rank, one spatial axis to zero, or use an extent that overflows a slice. Fixed 1025 and 8193 are accepted. |
| Extra input binding | Bind gain and index once each | Substitute an output name, the image name, an unknown name or a duplicate name. Omit an input to reject inference. |
| Output plane | Positive dimensions, valid channel and float32 values | Test an empty plane, channel equal to channel count, invalid batch, out-of-range head and integer tensor independently. |
| Color transforms | RGB or BGR with positive deviations | Switch packing and order independently. Short means and zero deviations fail. |
| Matte averaging | Equal lengths with a nonempty second pass | Omit the second pass for identity, change only its length for an error. |
| Reflection | Same RGB batch with reflection on and off | Compare aligned results for both paths. |

The numerical tests include endpoints, invalid input bytes, a zero-valued image, non-finite masks, logits and constant predictions. The native test matrix and region coverage are separate from the instrumented TypeScript MC/DC result.

## Extending the editor

1. Define a validated setting in core/preferences/preset. Update the schema version if old presets would change meaning. Add accepted and rejected examples.
2. Pass the value through the typed worker message. Keep browser I/O in browser and computation in the Rust crate. Pass whole buffers across the ABI.
3. Add the control and all four translations. Keep UI text as escaped Unicode in the ASCII source. Add a browser test and a fault case for the new behavior.
4. Run the architecture, coverage, stress and benchmark targets. The development worker logs failures locally. The production bundle removes diagnostics.

## Measurements

The release benchmark runs the exact WASM artifact through Node. Each case warms up before measurement. The input is a deterministic 320 by 320 RGBA pattern. Network timings exclude file selection, decoding and PNG encoding. RSS is the high-water mark of the running process, so later rows may retain earlier peaks. The seven-run inference samples provide a comparison on this machine. Their empirical 99th percentile is the maximum.

Measured on 2026-12-27 with Linux 6.18.64, AMD EPYC 9V74, 9 visible CPUs, 9,967 MiB RAM, Node 24.24.0 and Rust 1.101.0. Run `make bench` to reproduce. The verification case adds a SHA-256 check to a load of the same graph. The truncated case times rejection of the first 64 bytes. The largest matte in this benchmark is 1024 by 1024.

| Workload | Runs | Median ms | P99 ms | Max ms | Operations/s | Peak RSS MiB | WASM MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| truncated | 100 | 0.011 | 0.047 | 0.061 | 69217.229 | 208.148 | 143.688 |
| load | 100 | 5.885 | 8.210 | 8.860 | 166.732 | 210.023 | 143.688 |
| verified | 100 | 10.068 | 48.440 | 191.671 | 78.024 | 214.270 | 143.688 |
| matte 160 | 100 | 0.238 | 0.516 | 0.588 | 3835.635 | 214.270 | 143.688 |
| matte 320 | 100 | 1.024 | 1.304 | 1.355 | 957.199 | 222.809 | 143.688 |
| matte 1024 | 100 | 9.852 | 12.376 | 12.921 | 99.924 | 270.684 | 143.688 |
| standard | 7 | 2723.415 | 3008.768 | 3008.768 | 0.365 | 271.059 | 143.688 |
| fine | 7 | 4982.061 | 5324.831 | 5324.831 | 0.199 | 276.809 | 143.688 |

The release passed 95 Vitest cases and 11 native tests. Istanbul covered all 699 statements, 580 lines, 306 functions, 310 branches and 38 independent conditions in the measured product scope. The native report covered all 67 functions, 242 lines and 409 regions. The end-to-end run used seed 41151 and the stress run used seed 4202939014. The exported Next.js run issued 44 same-origin GET requests. The standalone run issued zero HTTP requests.

### Animation timing

The Chromium 158.0.8127.0 benchmark uses the same Linux machine and the release HTML in offline mode. It cycles through the three settings tabs, then alternates the preview of a processed 1200 by 960 PNG. Each sequence warms up for six actions and samples 18 actions spaced 160 ms apart. The narrow viewport is 375 by 812. The wide viewport is 1440 by 900. To compare an earlier build, run `node tests/bench/motion.mjs /path/to/Cutout.html`.

These measurements describe requestAnimationFrame callback intervals. Physical display refresh, GPU presentation and real phone performance require device testing. The peak is the largest sampled JavaScript heap, excluding the worker and native graphics allocations.

| Build | Action and width | Frames | Median ms | P99 ms | Max ms | Callbacks/s | Peak JS MiB |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0427681 | tabs 1440 | 171 | 16.70 | 16.80 | 50.00 | 59.31 | 18.01 |
| 0427681 | compare 1440 | 165 | 16.70 | 66.70 | 66.70 | 57.23 | 19.87 |
| 0427681 | tabs 375 | 162 | 16.70 | 66.60 | 183.30 | 55.55 | 18.09 |
| 0427681 | compare 375 | 167 | 16.70 | 33.30 | 83.30 | 57.92 | 19.85 |
| d0f86c8 | tabs 1440 | 171 | 16.70 | 16.80 | 50.00 | 59.31 | 20.98 |
| d0f86c8 | compare 1440 | 172 | 16.70 | 16.80 | 33.30 | 59.65 | 21.90 |
| d0f86c8 | tabs 375 | 171 | 16.70 | 16.80 | 50.00 | 59.31 | 20.97 |
| d0f86c8 | compare 375 | 168 | 16.70 | 50.00 | 66.60 | 58.27 | 21.80 |

The median was 16.70 ms in every case. The narrow comparison had a longer P99 interval in the new run, up from 33.30 to 50.00 ms. The measured maximum fell from 83.30 to 66.60 ms. These short runs can vary with host scheduling. The new UI used about 2 to 3 MiB more sampled JavaScript heap. The portable artifact grew from 11,822,263 to 12,044,654 bytes. The default model and engine were unchanged.
