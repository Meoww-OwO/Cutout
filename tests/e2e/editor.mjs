import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { server } from "../../tools/serve.mjs";
import { picture, mask } from "../support/runner/photo.mjs";
import { motion, reveal } from "./motion.mjs";
import { customExport, preferences } from "./preferences.mjs";

const host = "127.0.0.1";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const app = server().listen(0, host);
await once(app, "listening");
const base = "http://" + host + ":" + app.address().port;
const portable = pathToFileURL("dist/Cutout.html").href;
const desktop = { width: 1440, height: 900 };
const mobile = { width: 375, height: 812 };
const upload = "main input[type=file]";
const settings = ".actions button:last-child";
const tab = ".tabs button:last-child";
const accept = ".panel footer .primary";
const save = ".exports a";
const deadlines = 45000;
const seed = Number(process.env.SEED ?? randomBytes(2).readUInt16BE());
const sample = picture(400, 320);

async function download(page, selector)
{
    return (await Promise.all([page.waitForEvent("download"), page.locator(selector).click()]))[0];
}

async function examine(page, width, height, checkAlpha)
{
    await page.locator(save).waitFor({ timeout: deadlines });
    const file = await download(page, save);
    assert.equal(file.suggestedFilename(), "sample-cutout.png");
    const png = PNG.sync.read(await readFile(await file.path()));
    assert.deepEqual([png.width, png.height], [width, height]);
    if (checkAlpha)
    {
        assert.ok(mask(png, 0, 0) < 30);
        assert.ok(mask(png, width / 2, height / 2) > 220);
    }
    assert.match(await page.locator(".canvas img").evaluate(drag), /^image\/png:sample-cutout\.png:blob:/);
    await page.locator(".compare").click();
    assert.equal(await page.locator(".canvas img").getAttribute("draggable"), "false");
    await page.locator(".compare").click();
}

function drag(image)
{
    const transfer = new DataTransfer();
    image.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: transfer }));
    return transfer.getData("DownloadURL");
}

async function insert(page, file, action)
{
    await page.evaluate(({ base64, action }) =>
    {
        const transfer = new DataTransfer();
        transfer.items.add(new File([Uint8Array.from(atob(base64), value => value.charCodeAt(0))], "sample.png", { type: "image/png" }));
        if (action === "paste")
        {
            document.dispatchEvent(new ClipboardEvent("paste", { clipboardData: transfer }));
        }
        else
        {
            document.querySelector(".drop").dispatchEvent(new DragEvent("drop", { dataTransfer: transfer, bubbles: true, cancelable: true }));
        }
    }, { base64: file.buffer.toString("base64"), action });
}

async function preset(page)
{
    await page.locator(settings).click();
    await page.locator(".segments button:last-child").first().click();
    await page.locator(tab).click();
    await page.locator("#preset-title").fill("Studio");
    await page.locator(".save-wrap button").click();
    const exported = await download(page, "a[download='cutout.json']");
    const config = JSON.parse(await readFile(await exported.path(), "utf8"));
    assert.equal(config.name, "Studio");
    assert.equal(config.settings.quality, "standard");
    await page.locator(".equal button").first().click();
    const code = await download(page, ".qr a");
    await page.locator("#preset-title").fill("Changed");
    await page.locator('.panel input[accept^="image"]').setInputFiles({ name: "preset.png", mimeType: "image/png", buffer: await readFile(await code.path()) });
    await page.waitForFunction(() => document.querySelector("#preset-title").value === "Studio");
    await page.locator("#preset-title").fill("Other");
    await page.locator('.panel input[accept^=".json"]').setInputFiles({ name: "settings.json", mimeType: "application/json", buffer: await readFile(await exported.path()) });
    await page.waitForFunction(() => document.querySelector("#preset-title").value === "Studio");
    await page.locator(accept).click();
    await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
}

async function custom(page)
{
    await page.locator(".clear").click();
    await page.locator(settings).click();
    await page.locator('input[accept=".onnx"]').setInputFiles("tests/support/onnx/mean.onnx");
    await page.locator("select[name=model] option:nth-child(2)").waitFor({ state: "attached" });
    await page.locator("select[name=normalization]").selectOption("unit");
    await page.locator(".block:last-child .segments button:last-child").click();
    await page.locator(accept).click();
    await page.waitForFunction(() => !document.querySelector("dialog"));
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
    await page.locator(settings).click();
    assert.equal(await page.locator("select[name=normalization]").inputValue(), "unit");
    await page.locator(tab).click();
    assert.equal(await page.locator(".select-preset span").textContent(), "Studio");
    await page.locator(".panel-top button").click();
    await page.locator("dialog").waitFor({ state: "detached" });
    for (const offset of [0, 1, 2])
    {
        const width = 64 + ((seed + offset * 19) % 160);
        const height = 48 + ((seed + offset * 47) % 140);
        await insert(page, picture(width, height), offset ? "drop" : "paste");
        await examine(page, width, height, false);
        await page.locator(".clear").click();
    }
}

function network(request, log)
{
    if (request.url().startsWith("http"))
    {
        log.push([request.method(), request.url()]);
    }
}

async function scenario(url, viewport, offline)
{
    const page = await browser.newPage({ viewport, offline, locale: offline ? "vi-VN" : "fr-FR", acceptDownloads: true, colorScheme: "light" });
    const requests = [];
    const errors = [];
    page.on("request", request => network(request, requests));
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(deadlines);
    try
    {
        await page.goto(url, { waitUntil: "networkidle" });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);
        await motion(page);
        await preferences(page, offline ? "vi" : "en");
        await preset(page);
        const chooser = page.waitForEvent("filechooser");
        await page.locator(".pick").click();
        await (await chooser).setFiles(sample);
        await page.locator("progress").waitFor();
        await examine(page, 400, 320, true);
        await reveal(page);
        await custom(page);
        await customExport(page, sample, download, drag);
        await page.locator(upload).setInputFiles({ name: "empty.png", mimeType: "image/png", buffer: Buffer.alloc(0) });
        await page.locator("main [role=alert]").waitFor();
        assert.deepEqual(errors, []);
        assert.ok(requests.every(([method, resource]) => method === "GET" && new URL(resource).origin === base));
        if (offline)
        {
            assert.deepEqual(requests, []);
        }
        else
        {
            assert.ok(requests.some(([, resource]) => resource.includes("/runtime/cutout.wasm")));
            assert.ok(requests.some(([, resource]) => resource.includes("/weights/u2netp.onnx")));
        }
        process.stdout.write(JSON.stringify({ viewport, offline, requests: requests.length, errors }) + "\n");
    }
    catch (error)
    {
        process.stderr.write((await page.locator("body").innerText()).slice(0, 600) + "\n");
        throw error;
    }
    finally
    {
        await page.close();
    }
}

try
{
    process.stdout.write("Browser seed " + seed + "\n");
    assert.equal((await fetch(base, { method: "POST" })).status, 405);
    assert.equal((await fetch(base + "/absent")).status, 404);
    assert.equal((await fetch(base, { method: "HEAD" })).status, 200);
    await scenario(base, desktop, false);
    await scenario(portable, mobile, true);
}
finally
{
    app.close();
    await browser.close();
}
