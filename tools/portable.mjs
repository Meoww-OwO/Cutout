import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";

const directory = "node_modules/@fontsource-variable/inter/files/";
const stylePaths = ["app/base.css", "app/editor.css", "app/panel.css", "app/motion.css"];
const policy = "default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; connect-src data: blob:; worker-src blob:; img-src data: blob:; font-src data:; style-src 'unsafe-inline'; media-src blob:; base-uri 'none'; form-action 'none'";

function text(path)
{
    return readFileSync(path, "utf8");
}

function uri(path, type)
{
    return "data:" + type + ";base64," + readFileSync(path).toString("base64");
}

function font(subset, range)
{
    return "@font-face{font-family:'Inter Variable';font-weight:100 900;font-display:swap;src:url(" + uri(directory + "inter-" + subset + "-wght-normal.woff2", "font/woff2") + ") format('woff2');unicode-range:" + range + "}";
}

function script(source)
{
    return source.replace(/<\/script/gi, "<\\/script");
}

function workerSource()
{
    return text("public/runtime/worker.js").replace(/\/runtime\/cutout\.wasm\?v=[a-f0-9]{64}/, uri("public/runtime/cutout.wasm", "application/wasm")).replace(/\/weights\/u2netp\.onnx\?v=[a-f0-9]{64}/, uri("public/weights/u2netp.onnx", "application/octet-stream"));
}

const client = await build({ entryPoints: ["entry/portable.tsx"], write: false, bundle: true, minify: true, target: "es2022", format: "iife", define: { "process.env.NODE_ENV": '"production"' } });
const latin = font("latin", "U+0000-00FF,U+0100-017F,U+2000-206F,U+2122");
const vietnamese = font("vietnamese", "U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-036F,U+1EA0-1EF9");
const styles = latin + vietnamese + stylePaths.map(text).join("\n");
const head = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="' + policy + '"><title>Cutout</title><link rel="icon" href="' + uri("app/icon.svg", "image/svg+xml") + '"><style>' + styles + '</style></head>';
const body = '<body><main-root id="root"></main-root><script id="art" type="text/plain">' + uri("public/collage.webp", "image/webp") + '</script><script id="worker" type="text/plain">' + script(workerSource()) + '</script><script>' + script(client.outputFiles[0].text) + '</script>';
const notices = ["public/weights/NOTICE.txt", "public/weights/LICENSE.txt", "node_modules/@fontsource-variable/inter/LICENSE", "node_modules/react/LICENSE", "node_modules/react-dom/LICENSE", "node_modules/jsqr/LICENSE", "node_modules/qrcode/license", "node_modules/lucide-react/LICENSE", "node_modules/idb-keyval/LICENCE", "node_modules/zod/LICENSE", "node_modules/crc-32/LICENSE", "node_modules/@animate-ui/react/LICENSE.md", "node_modules/motion/LICENSE.md", "node_modules/framer-motion/LICENSE.md", "node_modules/motion-dom/LICENSE.md", "node_modules/motion-utils/LICENSE.md"];

const licenses = notices.map(text).join("\n");
writeFileSync("public/runtime/NOTICE.txt", licenses);
writeFileSync("dist/Cutout.html", head + body + '<template id="licenses">' + licenses.replaceAll("&", "&amp;").replaceAll("<", "&lt;") + "</template></body></html>");
