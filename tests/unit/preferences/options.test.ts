import { expect, test } from "vitest";
import { automatic, readArgs } from "../../../core/preferences/preset/arguments";
import { initial, profileSchema, defaults, decodePreset, createPreset } from "../../../core/preferences/preset/schema";

const legacy = { quality: "standard", normalization: "imagenet", model: null, threshold: 50, softness: 85, invert: false };
const old = { version: 1, name: "Old", settings: legacy };
const argument = { type: "i32" as const, name: "index", shape: [], values: [1] };
const malformed = [{ script: "noop" }, { std: [0, 0, 0] }, { std: [1e-60, 1, 1] }, { outputIndex: -1 }, { inputs: [argument, argument] }, { inputs: [{ ...argument, values: [1.2] }] }, { inputs: [{ ...argument, shape: [2] }] }, { mean: [1e50, 1, 1] }];
const preset = createPreset("Custom", { ...defaults, args: { ...automatic, inputs: [argument, { ...argument, name: "gain", type: "f32", values: [0.5] }] }, output: { ...defaults.output, width: 20000, format: "webp" } });

test("restores legacy profiles with automatic language", () => expect(profileSchema.parse({ version: 1, theme: "system", current: legacy, presets: [old], installed: null })).toEqual({ ...initial, presets: [createPreset("Old", defaults)] }));
test("reads old presets with their original PNG behavior", () => expect(decodePreset(JSON.stringify(old)).settings).toEqual(defaults));
test("round trips output options and custom tensors", () => expect(decodePreset(JSON.stringify(preset))).toEqual(preset));
test("resets empty arguments", () => expect(readArgs("   ")).toEqual({}));
test("expands user arguments only when running", () => expect(readArgs('{"std":[0.2,0.3,0.5]}')).toEqual({ std: [0.2, 0.3, 0.5] }));
test.each(malformed)("rejects malformed model parameters %j", value => expect(readArgs(JSON.stringify(value))).toBeNull());
