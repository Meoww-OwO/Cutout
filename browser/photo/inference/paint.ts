import { checkDimensions, PNG } from "../../../core/photo/input/limits";
import type { Output, Report } from "../task/protocol";
import { milestone } from "../task/protocol";

type Frame = { width: number, height: number };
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

async function png(drawing: OffscreenCanvasRenderingContext2D, source: ImageBitmap, mask: OffscreenCanvas, report: Report): Promise<Output>
{
    drawing.drawImage(source, 0, 0);
    drawing.globalCompositeOperation = "destination-in";
    drawing.imageSmoothingQuality = "high";
    drawing.drawImage(mask, 0, 0, source.width, source.height);
    report(milestone("encode"));
    return { kind: "png", width: source.width, height: source.height, blob: await drawing.canvas.convertToBlob({ type: PNG }) };
}

export function compose(source: ImageBitmap, frame: Frame, mask: Uint8Array, invert: boolean, report: Report)
{
    report(milestone("compose"));
    return png(surface(source), source, matte(surface(frame), mask, invert), report);
}
