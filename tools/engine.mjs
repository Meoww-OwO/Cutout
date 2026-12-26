import { execFileSync } from "node:child_process";
import { mkdirSync, copyFileSync } from "node:fs";

const target = "wasm32-unknown-unknown";
const generated = "dist/native";
const runtime = "public/runtime";
const options = { stdio: "inherit" };

mkdirSync(runtime, { recursive: true });
execFileSync("cargo", ["build", "--release", "--target", target], options);
execFileSync("wasm-bindgen", ["--remove-name-section", "--remove-producers-section", "--target", "web", "--out-dir", generated, "target/" + target + "/release/cutout.wasm"], options);
copyFileSync(generated + "/cutout_bg.wasm", runtime + "/cutout.wasm");
