# Development

The App Router in app owns static page generation. The engine in engine/src owns in-browser inference. The two targets share a build but no network API.

Run `make arch` for the TypeScript dependency rules, type checking and Rust lints. Run `make clean` to remove generated assets. The application uses the build-time value of NODE_ENV to distinguish development from production.
