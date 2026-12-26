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
    M --> N[Transparent PNG blob]
    N --> B
```

## Module map

The application shell coordinates the editor and preferences. Browser adapters depend on pure rules. The worker and offline entry points wire their own dependencies. The Rust crate has no I/O. The dependency rules reject cycles, upward imports and direct imports between sibling features.

| Path | Responsibility | Dependencies | Extend here for |
| --- | --- | --- | --- |
| app | Static page, metadata, icon, responsive styles | studio and generated site paths | Next.js routing or global styles |
| studio/workspace.tsx | One editor state, modal lifecycle, clipboard and object URLs | studio features, browser and core | New editor actions |
| studio/photo/upload | Picker and drag target | shared controls | Input gestures |
| studio/photo/export | Original comparison, PNG link and drag payload | core and shared controls | Output interactions |
| studio/preferences/dialog | Draft configuration and model inspection | preferences views, browser, core | Settings coordination |
| studio/preferences/adjustments | Segmented controls, sliders and local model choice | browser, core and shared views | Model parameters |
| studio/preferences/sharing | Named presets, file controls, camera lifecycle | browser, core and shared views | Preset interactions |
| studio/shared/controls | Header and loading indicators | shared language, browser protocol and core | Shared visual behavior |
| studio/shared/language | Vietnamese labels and safe error messages | browser stage type | Copy changes |
| browser/photo/task | Worker ownership, progress types, deadlines and cancellation | core and Worker API | New worker messages |
| browser/photo/loading | Bounded streaming, byte counts and integrity | task protocol and shared hash adapter | Resource transport |
| browser/photo/inference | RTen bindings, bitmap sampling and alpha compositing | generated bindings, loading, task and core | Image codecs or inference flow |
| browser/preferences/storage | Checksummed profile and model in one transaction | core, hash adapter and idb-keyval | Local persistence |
| browser/preferences/sharing | JSON, QR encoding, image and video frame sampling | core, jsQR and qrcode | New sharing formats |
| browser/shared/integrity | SHA-256 via Web Crypto | browser secure context | Resource checks |
| core/photo/input | MIME, size, dimension and filename rules | platform file types | Supported formats |
| core/preferences/preset | Versioned strict schemas and preset rules | Zod | Schema revisions and ranges |
| engine/src/segment/graph.rs | Model loading, shape constraints and first output | RTen and pixels | Additional compatible tensor layouts |
| engine/src/segment/pixels.rs | Planar RGB normalization and horizontal reflection | segment constants | Normalization modes |
| engine/src/segment/matte.rs | Prediction averaging, score normalization and opacity | segment constants | Mask transfer functions |
| entry | Worker message loop and portable page bootstrap | browser and studio | New launch targets |
| public/weights | U2NetP, attribution and license | upstream ONNX export | Default model changes |
| tools | Build bindings and manifests, package the offline edition, serve the static export, enforce coverage | Node, Cargo, esbuild and Istanbul | Build or QA automation |
| tests | Unit, fault, stress, browser, end-to-end and benchmark suites | application and fixtures | Regression cases |

The generated outputs are `dist/`, `public/runtime/`, `.next/` and `out/`. The compiler generates the WebAssembly bindings. The asset builder computes byte lengths and SHA-256 digests. The exported site requests content-versioned resources separately. The portable build replaces these URLs with embedded resources and disallows HTTP connections through its content security policy.

## Inference and memory

The worker validates the decoded dimensions, resizes the bitmap to the network tensor and sends one contiguous RGBA buffer to Rust. ImageNet preprocessing divides by the largest RGB value in the sample, floored at one, and applies channel means and standard deviations. A second pass in fine mode reflects the input and maps its prediction back to the original orientation before averaging.

The engine rejects mismatched output shapes and non-finite scores. It preserves a constant score instead of dividing by zero. The threshold controls the halfway point of the opacity ramp. Softness controls its width, floored at one percentage point. The browser scales the mask and uses destination-in compositing. The output alpha is the product of the original alpha and the mask. Inversion runs before composition.

A 4096 by 4096 RGBA surface occupies 64 MiB. A bitmap and an export surface can coexist with the model and its intermediate tensors. The WebAssembly module has a 768 MiB maximum memory and needs SIMD. One operating-system memory limit can be smaller than the runtime limit. A hostile or extremely large graph might exhaust memory or stop a browser process. Use trusted weights. A worker improves cancellation and memory lifetime but cannot guarantee recovery after process termination.

## Failure handling

- Built-in binary assets must match their generated length and digest. The loader checks each chunk before copying it. Requests time out after 90 seconds. A job has a 180 second deadline. Cancellation terminates the worker. A new attempt starts with a fresh instance.
- The editor retains the prior output while a replacement job runs. On errors or cancellation it can return to that preview. It revokes old object URLs after replacement, dismissal or unmount.
- A custom graph must load and execute on a sample tensor before installation. Each use compares the actual weight digest with the active model reference. The worker stops on a mismatch.
- The browser holds one profile and the installed model in a single IndexedDB record. Writes are queued. The panel waits for a completed write before closing. A checksum mismatch or schema failure causes the editor to use defaults and display a warning. Quota errors leave the current settings in memory.
- The QR reader accepts only versioned JSON. It does not navigate to decoded addresses. No camera access is requested until the user selects scanning. Camera tracks stop when the scan ends or the panel closes.
- Browser storage mediates filesystem operations. The app cannot issue fsync, test physical media, guarantee permanent storage, detect all faulty RAM or intercept every browser allocation. Direct filesystem journals, SQL, socket pools and server-side credential management do not apply to the editor. The provided server reads static files on loopback and rejects requests other than GET and HEAD.

## Testing

Run `make test` from the repository root. The unit tests cover graph geometry, reflection, color transforms, matte values, filename rules, presets and transfer checks. Small test graphs in tests/support/onnx exercise malformed ranks, inputs, output shapes and failed operations. The real U2NetP runs from the release WASM binary on a synthetic foreground.

The deterministic fault tests cover all interruption positions in a five-byte stream, surplus bytes, truncation, bit flips, rejected transactions, corrupt profiles and a Rust capacity overflow. Browser tests simulate missing canvas contexts, permission failures, late camera grants, worker crashes, cancellation, slow storage and timeouts. They run in Chromium through Vitest. Real power loss, a physical camera and OS-level file-manager drops are outside the automated suite.

The end-to-end test uses Playwright with the exported Next.js app at 1440 by 900 and the offline HTML at 375 by 812. It checks downloaded PNG pixels and dimensions, the drag payload, QR and JSON round trips, theme persistence, a custom ONNX model and immediate reload. The test records network requests. The hosted run permits only GETs to its own loopback origin. The offline run expects zero HTTP requests. The narrow viewport simulates a mobile layout on desktop Chromium.

Run `make stress` to exercise 10,000 generated inputs. This checks truncated and invalid JSON, round trips, mask lengths, non-finite predictions and reflection invariants. Set SEED to replay a failure. The stress cases supplement deterministic tests.

### Condition coverage

Run `make coverage`. The instrumented product scope is the Rust segmentation crate and the application TypeScript in app, studio, core, browser and entry. Generated bindings, dependencies, CSS, build scripts and test code are outside these product metrics.

Vitest 5.1.2 runs the Istanbul instrumenter 2.2.0 with MC/DC enabled. The coverage gate checks every reported statement, line, function, branch and independent condition. Cargo LLVM cov 0.9.4 on stable Rust 1.101.0 checks lines, functions and regions at 100 percent. Stable Rust did not emit native MC/DC counters in this build. The Rust compound decisions are checked by the following independent cases.

| Decision | Passing case | Independent failing cases |
| --- | --- | --- |
| Tensor layout [batch, channels, height, width] | [1, 3, 1, 1] | Change only batch to 0 or 2, channels to 4, height to 0 or 1025, or width to 0 or 1025 |
| Model input | One rank-four tensor | Add a second input while retaining rank, or reduce rank at one input |
| Output contract | Float [1, 1, 2, 2] for a 2 by 2 input | The identity fixture returns three channels. The tensor test changes only dtype, rank, batch, channels, width or height per failing input. |
| Matte averaging | Equal lengths with a nonempty second pass | Omit the second pass for identity, change only its length for an error |
| Reflection | Same RGB batch with reflection on and off | The reflection test compares aligned results for both paths |

All other Rust guards are single comparisons or matches. The numerical tests include endpoints, invalid input bytes, a zero-valued image, non-finite masks and constant predictions. Native region coverage and the table are separate from the instrumented TypeScript MC/DC result.

## Extending the editor

1. Define a validated setting in core/preferences/preset. Update the schema version if old presets would change meaning. Add accepted and rejected examples.
2. Pass the value through the typed worker message. Keep browser I/O in browser and computation in the Rust crate. Pass whole buffers across the ABI.
3. Add the control and its Vietnamese label. Keep UI text as escaped Unicode in the ASCII source. Add a browser test and a fault case for the new behavior.
4. Run the architecture, coverage, stress and benchmark targets. The development worker logs failures locally. The production bundle removes diagnostics.

## Measurements

The release benchmark runs the exact WASM artifact through Node. Each case warms up before measurement. The input is a deterministic 320 by 320 RGBA pattern. Network timings exclude file selection, decoding and PNG encoding. RSS is the high-water mark of the running process, so later rows may retain earlier peaks. The seven-run inference samples provide a comparison on this machine. Their empirical 99th percentile is the maximum.

Measured on 2026-12-26 with Linux 6.18.64, AMD EPYC 9V74, 9 visible CPUs, 9,967 MiB RAM, Node 24.24.0 and Rust 1.101.0. Run `make bench` to reproduce. The verification case adds a SHA-256 check to a load of the same graph. The truncated case times rejection of the first 64 bytes. The largest matte covers the supported 1024 by 1024 mask limit.

| Workload | Runs | Median ms | P99 ms | Max ms | Operations/s | Peak RSS MiB | WASM MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| truncated | 100 | 0.009 | 0.063 | 0.618 | 54395.659 | 216.504 | 143.625 |
| load | 100 | 7.175 | 12.667 | 14.108 | 135.806 | 218.129 | 143.625 |
| verified | 100 | 12.240 | 157.275 | 210.774 | 56.762 | 222.359 | 143.625 |
| matte 160 | 100 | 0.254 | 0.607 | 0.651 | 3483.193 | 222.359 | 143.625 |
| matte 320 | 100 | 1.126 | 1.765 | 1.862 | 859.992 | 230.168 | 143.625 |
| matte 1024 | 100 | 11.636 | 71.899 | 116.838 | 71.485 | 278.168 | 143.625 |
| standard | 7 | 3026.827 | 3248.265 | 3248.265 | 0.340 | 278.293 | 143.625 |
| fine | 7 | 6433.715 | 6934.858 | 6934.858 | 0.157 | 284.418 | 143.625 |

The latest checks passed 70 Vitest cases and 9 native tests. Istanbul recorded 501 statements, 419 lines, 234 functions, 211 branches and 17 independent conditions in its product scope, all covered. The native report recorded 36 functions, 125 lines and 199 regions, all covered. The two end-to-end scenarios passed twice after the storage regression fix. The stress run used seed 90372455.
