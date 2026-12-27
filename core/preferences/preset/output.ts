import { z } from "zod";

export const formats = ["png", "jpeg", "webp"] as const;
const text = z.string().regex(/^[^\x00]*$/);
export const outputSchema = z.strictObject({ format: z.enum(formats), width: z.uint32(), height: z.uint32(), quality: z.int().min(1).max(100), transparent: z.boolean(), color: z.string().regex(/^#[a-fA-F0-9]{6}$/), filename: text, title: text, author: text, copyright: text });
export type ExportOptions = z.infer<typeof outputSchema>;
export const original: ExportOptions = { format: "png", width: 0, height: 0, quality: 92, transparent: true, color: "#ffffff", filename: "{name}-cutout", title: "", author: "", copyright: "" };
