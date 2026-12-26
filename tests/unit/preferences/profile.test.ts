import { expect, test } from "vitest";
import { createPreset, decodePreset, defaults, MAX_MODEL_BYTES, MAX_NAME, MAX_PRESET_BYTES, modelName, needsModel, saveAs } from "../../../core/preferences/preset/schema";
import { fromJson, jsonLink, qrImage, scan } from "../../../browser/preferences/sharing/codec";
import { PNG } from "pngjs";

const first = createPreset("Print", defaults);
const variant = createPreset("Print", { ...defaults, threshold: 0, softness: 100, invert: true });
const alternate = createPreset("Poster", defaults);
const hash = "a".repeat(64);
const model = modelName(new File(["weights"], "My.onnx"), hash);
const withModel = { ...defaults, model };
const tooLong = "x".repeat(MAX_PRESET_BYTES + 1);
const invalid = [null, {}, [], { ...first, url: "https://example.invalid" }, { ...first, version: 0 }, { ...first, name: " " }, { ...first, name: "x".repeat(MAX_NAME + 1) }, { ...first, name: "x\nLine" }, ...[{ quality: 0 }, { softness: -1 }, { threshold: 101 }, { threshold: 1.1 }, { model: { name: "bad", hash: "short" } }].map(change => ({ ...first, settings: { ...defaults, ...change } }))];

test("bounds the serialized input before parsing", () => expect(() => decodePreset(tooLong)).toThrow("preset_size"));
test("bounds JSON files before reading", async () => expect(fromJson(new File([tooLong], "a.json"))).rejects.toThrow("preset_size"));
test("rejects malformed JSON", () => expect(() => decodePreset("{")).toThrow());
test.each(invalid)("rejects invalid preset %j", value => expect(() => decodePreset(JSON.stringify(value))).toThrow());
test("keeps unrelated presets", () => expect(saveAs([first, alternate], variant)).toEqual([variant, alternate]));
test("requires the right model", () => expect([needsModel(defaults, null), needsModel(withModel, null), needsModel(withModel, model), needsModel(withModel, { ...model, hash: "b".repeat(64) })]).toEqual([false, true, false, true]));
test("accepts maximum model size", () => expect(modelName({ name: "ok.ONNX", size: MAX_MODEL_BYTES } as File, hash).hash).toBe(hash));
test("rejects incorrect extensions", () => expect(() => modelName(new File([], "abc"), hash)).toThrow("onnx"));
test("rejects empty models", () => expect(() => modelName(new File([], "empty.onnx"), hash)).toThrow("empty"));
test("bounds model allocation", () => expect(() => modelName({ name: "huge.onnx", size: MAX_MODEL_BYTES + 1 } as File, hash)).toThrow("oversize"));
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
