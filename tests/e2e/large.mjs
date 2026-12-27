import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { defaults } from "../../core/preferences/preset/schema.ts";

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage({ offline: true });
const fixture = Array.from(readFileSync("tests/support/onnx/oversized.onnx"));
const width = 8400;
const height = 2010;

async function exercise({ fixture, defaults, width, height })
{
    const mib = 1024 * 1024;
    const url = URL.createObjectURL(new Blob([document.getElementById("worker").textContent], { type: "text/javascript" }));
    const documentField = Uint8Array.of(50, 128, 128, 128, 64);
    const weights = new File([Uint8Array.from(fixture), documentField, new Uint8Array(128 * mib)], "extended.onnx");
    const canvas = new OffscreenCanvas(width, height);
    const drawing = canvas.getContext("2d");
    drawing.fillStyle = "#ffffff";
    drawing.fillRect(0, 0, width / 2, height);
    const file = new File([await canvas.convertToBlob(), new Uint8Array(32 * mib)], "wide.png", { type: "image/png" });
    const inspection = await run({ kind: "inspect", weights });
    const output = await run({ kind: "photo", settings: { ...defaults, model: inspection.model }, file, weights });
    const bitmap = await createImageBitmap(output.blob);
    const result = { photoBytes: file.size, modelBytes: weights.size, inputHeight: inspection.height, width: bitmap.width, height: bitmap.height, format: output.blob.type };
    bitmap.close();
    URL.revokeObjectURL(url);
    return result;

    function run(job)
    {
        const worker = new Worker(url);
        return new Promise((resolve, reject) =>
        {
            worker.onerror = reject;
            worker.onmessage = ({ data }) =>
            {
                if (data.kind === "failure")
                {
                    reject(new Error(data.error));
                }
                else if (data.kind !== "progress")
                {
                    resolve(data);
                }
            };
            worker.postMessage(job);
        }).finally(() => worker.terminate());
    }
}

try
{
    await page.goto(pathToFileURL("dist/Cutout.html").href);
    const result = await page.evaluate(exercise, { fixture, defaults, width, height });
    assert.deepEqual([result.width, result.height, result.inputHeight, result.format], [width, height, 1025, "image/png"]);
    assert.ok(result.photoBytes > 32 * 1024 * 1024);
    assert.ok(result.modelBytes > 128 * 1024 * 1024);
    process.stdout.write(JSON.stringify(result) + "\n");
}
finally
{
    await browser.close();
}
