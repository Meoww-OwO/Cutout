import { expect, test } from "vitest";
import { readAsset, stream } from "../../../browser/photo/loading/stream";
import { digest } from "../../../browser/shared/integrity/sha";
import type { Progress } from "../../../browser/photo/task/protocol";

const payload = new Uint8Array([1, 2, 3, 4, 5]);
const asset = { size: payload.length, hash: await digest(payload), url: "/test" };

function supply(controller: ReadableStreamDefaultController<Uint8Array>, fault: number)
{
    for (const [index, byte] of payload.entries())
    {
        if (index === fault)
        {
            return controller.error(new Error("interrupted"));
        }
        controller.enqueue(new Uint8Array([byte]));
    }
    controller.close();
}

function read(size: number, fault = -1, log: Progress[] = [])
{
    return stream(new ReadableStream({ start: controller => supply(controller, fault) }), size, "weights", state => log.push(state));
}

function fetchBytes(response: Response)
{
    return readAsset(asset, "runtime", () => undefined, () => Promise.resolve(response));
}

async function progress(log: Progress[])
{
    expect(await read(asset.size, -1, log)).toEqual(payload);
    expect(log.map(step => step.bytes)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(log.map(step => step.percent)).toEqual([23, 29, 36, 42, 49, 56]);
}

test("records exact byte progress", () => progress([]));
test.each([...payload.keys()])("interrupts read at byte %i", async index => expect(read(asset.size, index)).rejects.toThrow("interrupted"));
test("rejects surplus bytes", async () => expect(read(asset.size - 1)).rejects.toThrow("integrity"));
test("rejects premature EOF", async () => expect(read(asset.size + 1)).rejects.toThrow("integrity"));
test("detects bit flips", async () => expect(fetchBytes(new Response(new Uint8Array([1, 3, 3, 4, 5])))).rejects.toThrow("integrity"));
test("rejects an empty response", async () => expect(fetchBytes(new Response(null))).rejects.toThrow("resource"));
test("rejects unavailable resources", async () => expect(fetchBytes(new Response(null, { status: 404 }))).rejects.toThrow("resource"));
test("verifies the clean bytes", async () => expect(fetchBytes(new Response(payload))).resolves.toEqual(payload));
