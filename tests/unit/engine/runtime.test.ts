import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { initSync, opacity, Segmenter } from "../../../dist/native/cutout.js";

const runtime = "public/runtime/cutout.wasm";
const weights = "public/weights/u2netp.onnx";
const edge = 320;
const side = edge / 4;
const channels = 4;

function square(index: number)
{
    return index >= side && index < edge - side;
}

function synthetic(_: number, index: number)
{
    return index % channels === 3 || (square(Math.floor(index / channels) % edge) && square(Math.floor(index / channels / edge))) ? 255 : 0;
}

function assertMask(mask: Uint8Array)
{
    expect(mask.length).toBe(edge * edge);
    expect(mask[0]).toBeLessThan(32);
    expect(mask[(edge * edge + edge) / 2]).toBeGreaterThan(220);
}

function infer(engine: Segmenter)
{
    try
    {
        expect([engine.width, engine.height]).toEqual([edge, edge]);
        assertMask(opacity(engine.predict(new Uint8Array(edge * edge * channels).map(synthetic), 0, false), [], 50, 90));
    }
    finally
    {
        engine.free();
    }
}

function actualNetwork()
{
    initSync({ module: readFileSync(runtime) });
    infer(new Segmenter(readFileSync(weights)));
}

test("runs the bundled network on a foreground square", actualNetwork, 60000);
