import { createServer } from "node:http";
import { createReadStream, statSync } from "node:fs";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const types = { ".wasm": "application/wasm", ".js": "text/javascript", ".json": "application/json", ".html": "text/html; charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8" };
const root = fileURLToPath(new URL("../out/", import.meta.url));
const host = "127.0.0.1";
const port = 4173;
const ok = 200;
const absent = 404;
const readonly = 405;
const policy = "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; worker-src 'self'; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";

function send(path, request, response)
{
    if (!path.startsWith(root) || !statSync(path, { throwIfNoEntry: false })?.isFile())
    {
        return response.writeHead(absent).end();
    }
    response.writeHead(ok, { "Content-Type": types[extname(path)] ?? "application/octet-stream", "Content-Length": statSync(path).size, "Cache-Control": request.url.includes("?v=") ? "private, max-age=31536000, immutable" : "no-cache", "Content-Security-Policy": policy, "X-Content-Type-Options": "nosniff" });
    if (request.method === "HEAD")
    {
        return response.end();
    }
    createReadStream(path).on("error", () => response.destroy()).pipe(response);
}

function serve(request, response)
{
    if (!["GET", "HEAD"].includes(request.method))
    {
        return response.writeHead(readonly).end();
    }
    try
    {
        const path = decodeURIComponent(new URL(request.url, "http://" + host).pathname);
        send(resolve(root, path === "/" ? "index.html" : "." + sep + path.slice(1)), request, response);
    }
    catch
    {
        response.writeHead(absent).end();
    }
}

export function server()
{
    return createServer(serve);
}

if (process.argv[1] === fileURLToPath(import.meta.url))
{
    server().listen(port, host, () => process.stdout.write("http://" + host + ":" + port + "\n"));
}
