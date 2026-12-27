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
            expect(output).toMatchObject({ kind: "image", width: 800, height: 533 });
            await expect(execute({ kind: "photo", file: photo, settings, weights: null }, silence)).rejects.toThrow("model");
            await expect(execute({ kind: "photo", file: photo, settings, weights: photo }, silence)).rejects.toThrow("model");
        }
    }
}

test("executes the selected graph with both quality options", custom);
test("rejects empty models before allocation", async () => expect(execute({ kind: "inspect", weights: new File([], "x.onnx") }, silence)).rejects.toThrow("empty"));
test("runs the default network", async () => expect(execute({ kind: "photo", file: photo, settings: defaults, weights: null }, silence)).resolves.toMatchObject({ kind: "image", width: 800 }), 60000);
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

async function outputFormats()
{
    const inspected = await execute({ kind: "inspect", weights: model }, silence);
    if (inspected.kind !== "model")
    {
        throw new Error("inspection");
    }
    const settings = { ...defaults, model: inspected.model };
    for (const format of ["png", "jpeg", "webp"] as const)
    {
        const output = { ...settings.output, title: "T\u00e1ch", author: "Cutout", copyright: "Studio", filename: "{name}-new", width: 160, color: "#ff0000", format, transparent: format === "jpeg" };
        const result = await execute({ kind: "photo", file: photo, settings: { ...settings, output }, weights: model }, silence);
        if (result.kind !== "image")
        {
            throw new Error("image");
        }
        expect(result.blob.type).toEqual("image/" + format);
        expect(result.name).toBe("picture-new." + (format === "jpeg" ? "jpg" : format));
        const bitmap = await createImageBitmap(result.blob);
        expect([bitmap.width, bitmap.height]).toEqual([160, 107]);
        const sample = pixels(bitmap, bitmap);
        expect(sample[0]).toBeGreaterThan(235);
        expect(sample[3]).toBe(255);
        bitmap.close();
        if (format === "png")
        {
            const bytes = await result.blob.text();
            expect(bytes).toContain("iTXtAuthor");
            expect(bytes).toContain("T\u00e1ch");
        }
    }
    await expect(execute({ kind: "photo", file: new File(["?"], "bad.png", { type: "image/png" }), settings, weights: model }, silence)).rejects.toThrow("decode");
    vi.spyOn(OffscreenCanvas.prototype, "convertToBlob").mockResolvedValueOnce(new Blob());
    await expect(execute({ kind: "photo", file: photo, settings, weights: model }, silence)).rejects.toThrow("encoder");
    vi.restoreAllMocks();
    for (const axes of [{ height: 1, width: 0xffffffff }, { width: 1, height: 0xffffffff }])
    {
        const output = { ...settings.output, ...axes };
        await expect(execute({ kind: "photo", file: photo, settings: { ...settings, output }, weights: model }, silence)).rejects.toThrow("memory");
    }
}

async function tensors()
{
    const weights = await file("/tests/support/onnx/args.onnx", "args.onnx", "application/octet-stream");
    for (const activation of ["probability", "sigmoid"] as const)
    {
        const settings: typeof defaults = { ...defaults, args: { activation, inputLayout: "nhwc", outputLayout: "nhwc", imageIndex: 1, outputIndex: 1, channel: 2, inputs: [{ name: "gain", type: "f32", shape: [1], values: [2] }, { name: "index", type: "i32", shape: [], values: [1] }] } };
        const inspection = await execute({ kind: "inspect", weights, settings }, silence);
        if (inspection.kind === "model")
        {
            const output = await execute({ kind: "photo", file: photo, settings: { ...settings, model: inspection.model }, weights }, silence);
            expect(output.kind).toBe("image");
        }
        expect(inspection.kind).toBe("model");
    }
}

test("encodes PNG text, JPEG and WebP, with red backgrounds and exact dimensions", outputFormats);
test("passes typed custom inputs through the WASM worker pipeline", tensors);
