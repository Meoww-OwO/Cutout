import { decodePreset, type Preset } from "../../../core/preferences/preset/schema";

const margin = 4;
const scale = 7;

export async function qrImage(preset: Preset)
{
    return (await import("qrcode")).default.toDataURL(JSON.stringify(preset), { margin, scale, errorCorrectionLevel: "M" });
}

export function jsonLink(preset: Preset)
{
    return "data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(preset, null, 4));
}

export async function scan(pixels: ImageData)
{
    return (await import("jsqr")).default(pixels.data, pixels.width, pixels.height)?.data;
}

export async function fromJson(file: File)
{
    return decodePreset(await file.text());
}
