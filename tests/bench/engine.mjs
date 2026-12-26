import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cpus, totalmem, type, release } from "node:os";
import { initSync, Segmenter, opacity } from "../../dist/native/cutout.js";

const mib = 1024 * 1024;
const runtime = initSync({ module: readFileSync("public/runtime/cutout.wasm") });
const model = readFileSync("public/weights/u2netp.onnx");
const engine = new Segmenter(model);
const input = new Uint8Array(engine.width * engine.height * 4).map((_, i) => (i * 31 + Math.floor(i / 113)) % 256);
const mask = engine.predict(input, 0, false);
const digest = await crypto.subtle.digest("SHA-256", model);
const sampleCount = 7;
const series = 100;
const unit = 1000;

function record(name, times)
{
    times.sort((a, b) => a - b);
    const median = times[Math.floor(times.length / 2)];
    const p99 = times[Math.ceil(times.length * 0.99) - 1];
    const peak = process.resourceUsage().maxRSS / 1024;
    const speed = unit * times.length / times.reduce((sum, time) => sum + time, 0);
    process.stdout.write([name, times.length, median, p99, times.at(-1), speed, peak, runtime.memory.buffer.byteLength / mib].map(format).join(" | ") + "\n");
}

function format(value)
{
    return typeof value === "number" ? value.toFixed(3) : value;
}

async function time(task, started)
{
    await task();
    return performance.now() - started;
}

async function seriesOf(name, count, task)
{
    const times = [];
    await task();
    for (let iteration = 0; iteration < count; ++iteration)
    {
        times.push(await time(task, performance.now()));
    }
    record(name, times);
}

function predict(fine)
{
    return opacity(engine.predict(input, 0, false), fine ? engine.predict(input, 0, true) : [], 50, 85);
}

function reject()
{
    assert.throws(() => new Segmenter(model.subarray(0, 64)));
}

function load()
{
    new Segmenter(model).free();
}

async function verified()
{
    assert.deepEqual(await crypto.subtle.digest("SHA-256", model), digest);
    load();
}

function blend(edge)
{
    const values = new Float32Array(edge * edge);
    values.set(mask.slice(0, values.length));
    return () => opacity(values, [], 50, 85);
}

process.stdout.write([type(), release(), cpus()[0].model, cpus().length, Math.round(totalmem() / mib), process.version].join(" ") + "\n");
process.stdout.write("case | n | median ms | p99 ms | max ms | ops/s | peak RSS MiB | WASM MiB\n");
await seriesOf("truncated", series, reject);
await seriesOf("load", series, load);
await seriesOf("verified", series, verified);
for (const edge of [160, 320, 1024])
{
    await seriesOf("matte " + edge, series, blend(edge));
}
await seriesOf("standard", sampleCount, () => predict(false));
await seriesOf("fine", sampleCount, () => predict(true));
engine.free();
