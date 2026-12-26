import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { decodePreset, createPreset, defaults } from "../../core/preferences/preset/schema.ts";
import { initSync, opacity, Segmenter } from "../../dist/native/cutout.js";
import { readFileSync } from "node:fs";

const seed = Number(process.env.SEED ?? randomBytes(4).readUInt32BE());
const count = 10000;
const maskLimit = 4096;
const bits = 8;
const size = 256;
const graph = readFileSync("tests/support/onnx/mean.onnx");
const raster = new Uint8Array(16);
const clean = JSON.stringify(createPreset("Sample", defaults));

class Sequence
{
    state = seed;

    next(limit)
    {
        this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
        return this.state % limit;
    }
}

const random = new Sequence();

function fuzz(index)
{
    const invalid = clean.slice(0, index) + "\x00" + clean.slice(index);
    assert.throws(() => decodePreset(invalid));
    assert.throws(() => decodePreset(clean.slice(0, index)));
    const settings = { ...defaults, threshold: random.next(101), softness: random.next(101), invert: Boolean(random.next(2)) };
    assert.deepEqual(decodePreset(JSON.stringify(createPreset("Stress", settings))).settings, settings);
}

function matte(length)
{
    const values = new Float32Array(length).map(() => random.next(size) / size);
    const alpha = opacity(values, [], random.next(101), random.next(101));
    assert.equal(alpha.length, length);
    assert.throws(() => opacity(values, [NaN], 50, 85));
}

function run(engine)
{
    for (let i = 0; i < count; ++i)
    {
        fuzz(random.next(clean.length));
        matte(1 + random.next(maskLimit));
        raster[random.next(raster.length)] ^= 1 << random.next(bits);
        assert.deepEqual(engine.predict(raster, i % 3, false), engine.predict(raster, i % 3, true));
    }
    engine.free();
}

process.stdout.write("Stress seed " + seed + "\n");
initSync({ module: readFileSync("public/runtime/cutout.wasm") });
run(new Segmenter(graph));
process.stdout.write(count + " preset, mask and reflection checks passed\n");
