import { z } from "zod";

const index = z.uint32();
const positive = index.positive();
const real = z.float32();
const layout = z.enum(["nchw", "nhwc"]);
const vector = z.tuple([real, real, real]);
const scale = real.positive().refine(value => Math.fround(value) > 0);
const tensor = z.strictObject({ name: z.string().min(1), type: z.enum(["f32", "i32"]), shape: z.array(positive), values: z.array(real) }).refine(matches);
const inputs = z.array(tensor).refine(list => new Set(list.map(input => input.name)).size === list.length);
export const activations = ["minmax", "probability", "sigmoid"] as const;
export const argumentSchema = z.strictObject({ imageIndex: index, inputWidth: positive, inputHeight: positive, inputLayout: layout, outputIndex: index, outputLayout: layout, channel: index, bgr: z.boolean(), activation: z.enum(activations), mean: vector, std: z.tuple([scale, scale, scale]), inputs }).partial();
export type ModelArgs = z.infer<typeof argumentSchema>;
export const automatic: Required<ModelArgs> = { imageIndex: 0, inputWidth: 320, inputHeight: 320, inputLayout: "nchw", outputIndex: 0, outputLayout: "nchw", channel: 0, bgr: false, activation: "minmax", mean: [0, 0, 0], std: [1, 1, 1], inputs: [] };

function matches({ shape, values, type }: { shape: number[], values: number[], type: string })
{
    if (shape.reduce((size, axis) => size * axis, 1) !== values.length)
    {
        return false;
    }
    return type === "f32" || z.array(z.int32()).safeParse(values).success;
}

export function readArgs(text: string)
{
    try
    {
        return argumentSchema.parse(JSON.parse(text.trim() || "{}"));
    }
    catch
    {
        return null;
    }
}
