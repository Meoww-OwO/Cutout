# Cutout

Cutout removes image backgrounds in the browser. The static Next.js export serves the interface, a Rust WebAssembly runtime and separate ONNX weights.

Use Node.js 24, npm, GNU Make, Rust 1.94 or later and the wasm32-unknown-unknown target. Run `rustup target add wasm32-unknown-unknown` and `make`. On Windows, use WSL for Make. The build copies .env.example to .env if necessary. There are no keys to configure.

See [DEVELOPMENT.md](DEVELOPMENT.md) for the module boundaries.
