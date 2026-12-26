import { checkDimensions, checkPhoto } from "../../../core/photo/input/limits";
import { scan } from "./codec";

const maxSide = 1200;

function image(drawing: CanvasRenderingContext2D | null, source: CanvasImageSource, width: number, height: number)
{
    if (!drawing)
    {
        throw new Error("memory");
    }
    drawing.canvas.width = width;
    drawing.canvas.height = height;
    drawing.drawImage(source, 0, 0, width, height);
    return drawing.getImageData(0, 0, width, height);
}

function frame(source: CanvasImageSource, width: number, height: number)
{
    return scaled(source, width, height, Math.min(1, maxSide / Math.max(width, height)));
}

function scaled(source: CanvasImageSource, width: number, height: number, ratio: number)
{
    return image(document.createElement("canvas").getContext("2d"), source, Math.round(width * ratio), Math.round(height * ratio));
}

async function photo(bitmap: ImageBitmap)
{
    try
    {
        checkDimensions(bitmap);
        return await scan(frame(bitmap, bitmap.width, bitmap.height));
    }
    finally
    {
        bitmap.close();
    }
}

export async function fromPhoto(file: File)
{
    checkPhoto(file);
    return photo(await createImageBitmap(file));
}

export function fromVideo(source: HTMLVideoElement)
{
    return scan(frame(source, source.videoWidth, source.videoHeight));
}
