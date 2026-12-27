import { z } from "zod";
import { argumentSchema } from "./arguments.ts";
import { original, outputSchema } from "./output.ts";

export const MAX_NAME = 48;
export const MAX_PRESET_BYTES = 8192;
export const LANGUAGES = ["auto", "en", "vi", "ja", "es"] as const;
export const THEMES = ["system", "light", "dark"] as const;
export const SCALES = ["imagenet", "unit", "signed", "custom"] as const;
export const QUALITIES = ["standard", "fine"] as const;
const REVISION = 1;
const name = z.string().trim().min(1).max(MAX_NAME).regex(/^[^\x00-\x1f\x7f]+$/);
const percentage = z.number().int().min(0).max(100);
const reference = z.strictObject({ name: z.string().min(1), hash: z.string().regex(/^[a-f0-9]{64}$/) });
const adjustments = z.strictObject({ model: reference.nullable(), quality: z.enum(QUALITIES), normalization: z.enum(SCALES), threshold: percentage, softness: percentage, invert: z.boolean(), args: argumentSchema.default({}), output: outputSchema.default(original) });
const preset = z.strictObject({ version: z.literal(REVISION), name, settings: adjustments });
export const profileSchema = z.strictObject({ version: z.literal(REVISION), theme: z.enum(THEMES), language: z.enum(LANGUAGES).default("auto"), current: adjustments, presets: z.array(preset), installed: reference.nullable() });

export type Settings = z.infer<typeof adjustments>;
export type ModelRef = z.infer<typeof reference>;
export type Preset = z.infer<typeof preset>;
export type Profile = z.infer<typeof profileSchema>;
export type Language = Profile["language"];
export type Theme = Profile["theme"];

export const defaults: Settings = { model: null, quality: "standard", normalization: "imagenet", threshold: 50, softness: 85, invert: false, args: {}, output: original };
export const initial: Profile = { version: REVISION, theme: "system", language: "auto", current: defaults, presets: [], installed: null };

export function createPreset(title: string, settings: Settings)
{
    return preset.parse({ version: REVISION, name: title, settings });
}

export function decodePreset(text: string)
{
    if (text.length > MAX_PRESET_BYTES)
    {
        throw new RangeError("preset_size");
    }
    return preset.parse(JSON.parse(text));
}

export function saveAs(list: Preset[], entry: Preset)
{
    return [entry, ...list.filter(saved => saved.name !== entry.name)];
}

export function needsModel(settings: Settings, installed: ModelRef | null)
{
    if (settings.model === null)
    {
        return false;
    }
    return settings.model.hash !== installed?.hash;
}

export function modelName(file: File, hash: string)
{
    if (!file.name.toLowerCase().endsWith(".onnx"))
    {
        throw new Error("onnx");
    }
    if (file.size === 0)
    {
        throw new Error("empty");
    }
    return reference.parse({ name: file.name, hash });
}
