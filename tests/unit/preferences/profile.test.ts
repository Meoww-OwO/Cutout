import { expect, test } from "vitest";
import { createPreset, decodePreset, defaults, MAX_NAME, modelName, needsModel, saveAs } from "../../../core/preferences/preset/schema";
import { fromJson, jsonLink, qrImage, scan } from "../../../browser/preferences/sharing/codec";
import { PNG } from "pngjs";

const first = createPreset("Print", defaults);
const variant = createPreset("Print", { ...defaults, threshold: 0, softness: 100, invert: true });
const alternate = createPreset("Poster", defaults);
const hash = "a".repeat(64);
const model = modelName(new File(["weights"], "My.onnx"), hash);
const withModel = { ...defaults, model };
const extent = 4096;
const large = createPreset("Vector", { ...defaults, args: { inputs: [{ name: "scales", type: "f32", shape: [extent], values: Array(extent).fill(0.5) }] } });
const invalid = [null, {}, [], { ...first, url: "https://example.invalid" }, { ...first, version: 0 }, { ...first, name: " " }, { ...first, name: "x".repeat(MAX_NAME + 1) }, { ...first, name: "x\nLine" }, ...[{ quality: 0 }, { softness: -1 }, { threshold: 101 }, { threshold: 1.1 }, { model: { name: "bad", hash: "short" } }].map(change => ({ ...first, settings: { ...defaults, ...change } }))];

test("rejects invalid JSON files even with leading padding", async () => expect(fromJson(new File([" ".repeat(8192) + "{}"], "bad.json"))).rejects.toThrow());
test("imports long custom tensor presets exported through JSON", async () => expect(await fromJson(new File([await (await fetch(jsonLink(large))).blob()], "large.json"))).toEqual(large));
test("rejects malformed JSON", () => expect(() => decodePreset("{")).toThrow());
test.each(invalid)("rejects invalid preset %j", value => expect(() => decodePreset(JSON.stringify(value))).toThrow());
test("keeps unrelated presets", () => expect(saveAs([first, alternate], variant)).toEqual([variant, alternate]));
test("requires the right model", () => expect([needsModel(defaults, null), needsModel(withModel, null), needsModel(withModel, model), needsModel(withModel, { ...model, hash: "b".repeat(64) })]).toEqual([false, true, false, true]));
test("does not cap model size", () => expect(modelName({ name: "ok.ONNX", size: Number.MAX_SAFE_INTEGER } as File, hash).hash).toBe(hash));
test("rejects incorrect extensions", () => expect(() => modelName(new File([], "abc"), hash)).toThrow("onnx"));
test("rejects empty models", () => expect(() => modelName(new File([], "empty.onnx"), hash)).toThrow("empty"));
test("round trips a JSON download", async () => expect(await fromJson(new File([await (await fetch(jsonLink(first))).blob()], "a.json"))).toEqual(first));

function pixels(png: PNG)
{
    return { width: png.width, height: png.height, data: new Uint8ClampedArray(png.data) } as ImageData;
}

async function recover(preset: typeof first)
{
    return decodePreset((await scan(pixels(PNG.sync.read(Buffer.from((await qrImage(preset)).split(",")[1], "base64")))))!);
}

test("reads the actual QR pixels", async () => expect(await recover(createPreset("\u1ea2nh c\u1ee7a t\u00f4i", withModel))).toEqual(createPreset("\u1ea2nh c\u1ee7a t\u00f4i", withModel)));
test("ignores frames without codes", async () => expect(await scan(pixels(new PNG({ width: 64, height: 64 })))).toBeUndefined());
