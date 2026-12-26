export const MAX_PHOTO_BYTES = 32 * 1024 * 1024;
export const MAX_PIXELS = 4096 * 4096;
export const MAX_EDGE = 8192;
export const FORMATS = ["image/jpeg", "image/png", "image/webp"];
export const ACCEPT = FORMATS.join(",");
export const PNG = "image/png";
const extension = /\.[^.]*$/;
const illegal = /[<>:"/\\|?*\x00-\x1f]/g;

export function checkPhoto(file: File)
{
    if (!FORMATS.includes(file.type))
    {
        throw new Error("format");
    }
    if (file.size === 0)
    {
        throw new Error("empty");
    }
    if (file.size > MAX_PHOTO_BYTES)
    {
        throw new Error("size");
    }
}

export function checkDimensions({ width, height }: { width: number, height: number })
{
    if (Math.min(width, height) < 1)
    {
        throw new Error("decode");
    }
    if (Math.max(width, height) > MAX_EDGE)
    {
        throw new Error("dimensions");
    }
    if (width * height > MAX_PIXELS)
    {
        throw new Error("dimensions");
    }
}

export function outputName(name: string)
{
    return (name.replace(extension, "").replace(illegal, "_").trim() || "image") + "-cutout.png";
}
