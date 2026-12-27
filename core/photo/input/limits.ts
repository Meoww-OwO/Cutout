export const FORMATS = ["image/jpeg", "image/png", "image/webp"];
export const ACCEPT = FORMATS.join(",");
export const PNG = "image/png";
export type Frame = { width: number, height: number };
const extension = /\.[^.]*$/;
const illegal = /[<>:"/\\|?*\x00-\x1f]/g;
const suffix = /[. ]+$/;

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
}

export function checkDimensions({ width, height }: Frame)
{
    if (Math.min(width, height) < 1)
    {
        throw new Error("decode");
    }
}

export function resize(source: Frame, target: Frame)
{
    if (!target.width && !target.height)
    {
        return { width: source.width, height: source.height };
    }
    return { width: target.width ? target.width : Math.max(1, Math.round(target.height * source.width / source.height)), height: target.height ? target.height : Math.max(1, Math.round(target.width * source.height / source.width)) };
}

export function outputName(name: string, template: string, format: string)
{
    const source = name.replace(extension, "").trim() || "image";
    const base = (template.trim() || "{name}-cutout").replaceAll("{name}", () => source).replace(illegal, "_").replace(suffix, "").trim();
    return (base || "image") + "." + (format === "jpeg" ? "jpg" : format);
}
