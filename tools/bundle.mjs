import { build } from "esbuild";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

function fingerprint(path, bytes)
{
    const hash = createHash("sha256").update(bytes).digest("hex");
    return { hash, url: path + "?v=" + hash, size: bytes.length };
}

function asset(path)
{
    return fingerprint(path, readFileSync("public" + path));
}

const runtime = asset("/runtime/cutout.wasm");
const weights = asset("/weights/u2netp.onnx");
const mode = process.argv.includes("--dev") ? "development" : "production";
const worker = "/runtime/worker.js";

writeFileSync("dist/assets.ts", "export const runtime = " + JSON.stringify(runtime) + ";\nexport const weights = " + JSON.stringify(weights) + ";\n");
await build({ entryPoints: ["entry/worker.ts"], bundle: true, format: "iife", target: "es2022", minify: mode === "production", define: { "import.meta.url": "self.location.href", "process.env.NODE_ENV": JSON.stringify(mode) }, outfile: "public" + worker });
writeFileSync("dist/site.ts", "export const site = " + JSON.stringify({ worker: asset(worker).url, illustration: asset("/collage.webp").url }) + ";\n");
