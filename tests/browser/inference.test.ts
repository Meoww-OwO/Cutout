import { pixels } from "../../browser/photo/inference/paint";
import { expect, test, vi } from "vitest";
import { execute } from "../../browser/photo/inference/network";
import { defaults } from "../../core/preferences/preset/schema";
import { qrImage } from "../../browser/preferences/sharing/codec";
import { createPreset } from "../../core/preferences/preset/schema";
import { fromPhoto, fromVideo } from "../../browser/preferences/sharing/camera";

async function file(url: string, name: string, type: string)
{
    return new File([await (await fetch(url)).blob()], name, { type });
}

const model = await file("/tests/support/onnx/mean.onnx", "test.onnx", "application/octet-stream");
const photo = await file("/collage.webp", "picture.webp", "image/webp");
const silence = () => undefined;

async function custom()
{
    const inspection = await execute({ kind: "inspect", weights: model }, silence);
    expect(inspection.kind).toBe("model");
    if (inspection.kind === "model")
    {
        for (const invert of [true, false])
        {
            const settings = { ...defaults, model: inspection.model, invert, quality: invert ? "fine" as const : "standard" as const };
            const output = await execute({ kind: "photo", file: photo, settings, weights: model }, silence);
            expect(output).toMatchObject({ kind: "png", width: 800, height: 533 });
            await expect(execute({ kind: "photo", file: photo, settings, weights: null }, silence)).rejects.toThrow("model");
            await expect(execute({ kind: "photo", file: photo, settings, weights: photo }, silence)).rejects.toThrow("model");
        }
    }
}

test("executes the selected graph with both quality options", custom);
test("rejects empty models before allocation", async () => expect(execute({ kind: "inspect", weights: new File([], "x.onnx") }, silence)).rejects.toThrow("oversize"));
test("rejects oversized models", async () => expect(execute({ kind: "inspect", weights: { size: Number.MAX_SAFE_INTEGER } as File }, silence)).rejects.toThrow("oversize"));
test("runs the default network", async () => expect(execute({ kind: "photo", file: photo, settings: defaults, weights: null }, silence)).resolves.toMatchObject({ kind: "png", width: 800 }), 60000);
test("decodes a QR image file", async () => expect(await fromPhoto(await file(await qrImage(createPreset("Test", defaults)), "qr.png", "image/png"))).toBe(JSON.stringify(createPreset("Test", defaults))));

async function unavailableCanvas()
{
    const method = vi.spyOn(OffscreenCanvas.prototype, "getContext").mockReturnValueOnce(null);
    try
    {
        expect(() => pixels({ width: 1, height: 1 } as ImageBitmap, { width: 1, height: 1 })).toThrow("memory");
    }
    finally
    {
        method.mockRestore();
    }
    const canvas = Object.assign(document.createElement("canvas"), { videoWidth: 40, videoHeight: 40 });
    expect(await fromVideo(canvas as unknown as HTMLVideoElement)).toBeUndefined();
    const context = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValueOnce(null);
    try
    {
        expect(() => fromVideo(canvas as unknown as HTMLVideoElement)).toThrow("memory");
    }
    finally
    {
        context.mockRestore();
    }
}

test("reports unavailable canvas surfaces", unavailableCanvas);
