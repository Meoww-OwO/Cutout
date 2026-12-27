import { checkDimensions, resize, outputName, type Frame } from "../../../core/photo/input/limits";
import type { Output, Report } from "../task/protocol";
import { milestone } from "../task/protocol";

import { metadata } from "./metadata";
import type { Settings } from "../../../core/preferences/preset/schema";
import type { ExportOptions } from "../../../core/preferences/preset/output";
const alpha = 3;
const stride = 4;
const maxAlpha = 255;

function context(canvas: OffscreenCanvas)
{
    return requireSurface(canvas.getContext("2d"));
}

function requireSurface(drawing: OffscreenCanvasRenderingContext2D | null)
{
    if (!drawing)
    {
        throw new Error("memory");
    }
    return drawing;
}

function surface({ width, height }: Frame)
{
    return context(new OffscreenCanvas(width, height));
}

function sample(source: ImageBitmap, drawing: OffscreenCanvasRenderingContext2D, { width, height }: Frame)
{
    drawing.imageSmoothingQuality = "high";
    drawing.drawImage(source, 0, 0, width, height);
    return new Uint8Array(drawing.getImageData(0, 0, width, height).data.buffer);
}

export function pixels(source: ImageBitmap, frame: Frame)
{
    checkDimensions(source);
    return sample(source, surface(frame), frame);
}

function fill(image: ImageData, values: Uint8Array, invert: boolean)
{
    for (let i = 0; i < values.length; ++i)
    {
        image.data[i * stride + alpha] = invert ? maxAlpha - values[i] : values[i];
    }
    return image;
}

function matte(drawing: OffscreenCanvasRenderingContext2D, values: Uint8Array, invert: boolean)
{
    drawing.putImageData(fill(drawing.createImageData(drawing.canvas.width, drawing.canvas.height), values, invert), 0, 0);
    return drawing.canvas;
}

async function encode(canvas: OffscreenCanvas, options: ExportOptions, name: string): Promise<Output>
{
    const type = "image/" + options.format;
    const blob = await canvas.convertToBlob({ type, quality: options.quality / 100 });
    if (blob.type !== type)
    {
        throw new Error("encoder");
    }
    return { kind: "image", name: outputName(name, options.filename, options.format), width: canvas.width, height: canvas.height, blob: metadata(blob, options) };
}

function draw(drawing: OffscreenCanvasRenderingContext2D, source: ImageBitmap, mask: OffscreenCanvas, options: ExportOptions, name: string, report: Report)
{
    const { width, height } = drawing.canvas;
    drawing.imageSmoothingQuality = "high";
    drawing.drawImage(source, 0, 0, width, height);
    drawing.globalCompositeOperation = "destination-in";
    drawing.drawImage(mask, 0, 0, width, height);
    if (options.format === "jpeg" || !options.transparent)
    {
        drawing.globalCompositeOperation = "destination-over";
        drawing.fillStyle = options.color;
        drawing.fillRect(0, 0, width, height);
    }
    report(milestone("encode"));
    return encode(drawing.canvas, options, name);
}

export function compose(source: ImageBitmap, frame: Frame, mask: Uint8Array, settings: Settings, name: string, report: Report)
{
    report(milestone("compose"));
    const target = resize(source, settings.output);
    const drawing = surface(target);
    if (drawing.canvas.width !== target.width || drawing.canvas.height !== target.height)
    {
        throw new Error("memory");
    }
    return draw(drawing, source, matte(surface(frame), mask, settings.invert), settings.output, name, report);
}
