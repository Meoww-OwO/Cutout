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

function tensorInputs()
{
    initSync({ module: readFileSync(runtime) });
    const graph = Segmenter.open(readFileSync("tests/support/onnx/args.onnx"), 1, 2, 2, true);
    try
    {
        graph.select(1, 0, true);
        graph.colors(true, [0, 0, 0], [0.5, 0.5, 0.5]);
        graph.floats("gain", [1], [2]);
        graph.integers("index", [], [3]);
        expect(graph.predict(new Uint8Array(16).fill(255), 3, false)).toEqual(Float32Array.of(7, 7, 7, 7));
        expect([graph.mask_width, graph.mask_height]).toEqual([2, 2]);
    }
    finally
    {
        graph.free();
    }
}

test("binds scalar and vector arguments to a multi-output NHWC graph in WASM", tensorInputs);

function extendedOperators()
{
    initSync({ module: readFileSync(runtime) });
    const graph = new Segmenter(readFileSync("tests/support/onnx/optional.onnx"));
    try
    {
        const values = graph.predict(new Uint8Array(16), 0, false);
        expect(values.length).toBe(4);
        expect(values.every(score => score >= 0.2 && score <= 0.6)).toBe(true);
    }
    finally
    {
        graph.free();
    }
}

test("loads graphs that require RTen optional operators", extendedOperators);
