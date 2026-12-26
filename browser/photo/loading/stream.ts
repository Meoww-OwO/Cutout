import { digest } from "../../shared/integrity/sha";
import { steps, type Report } from "../task/protocol";

export type Asset = { url: string, size: number, hash: string };
type Part = "runtime" | "weights";
type Transfer = { stage: Part, report: Report, bytes: Uint8Array<ArrayBuffer>, count: number };
const limit = 90000;
const finish = { runtime: steps.weights, weights: steps.load };

function accept(state: Transfer, chunk: Uint8Array)
{
    if (state.count + chunk.length > state.bytes.length)
    {
        throw new Error("integrity");
    }
    state.bytes.set(chunk, state.count);
    state.count += chunk.length;
    notify(state);
}

function notify({ stage, report, bytes, count }: Transfer)
{
    report({ stage, bytes: count, total: bytes.length, percent: Math.floor(steps[stage] + (finish[stage] - steps[stage]) * count / bytes.length) });
}

async function drain(reader: ReadableStreamDefaultReader<Uint8Array>, state: Transfer)
{
    notify(state);
    try
    {
        for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read())
        {
            accept(state, chunk.value);
        }
        if (state.count !== state.bytes.length)
        {
            throw new Error("integrity");
        }
        return state.bytes;
    }
    finally
    {
        reader.releaseLock();
    }
}

export function stream(input: ReadableStream<Uint8Array>, size: number, stage: Part, report: Report)
{
    return drain(input.getReader(), { stage, report, bytes: new Uint8Array(size), count: 0 });
}

async function verify(bytes: Uint8Array<ArrayBuffer>, expected: string)
{
    if (await digest(bytes) !== expected)
    {
        throw new Error("integrity");
    }
    return bytes;
}

async function download(response: Response, asset: Asset, part: Part, report: Report)
{
    if (!response.ok)
    {
        throw new Error("resource");
    }
    if (!response.body)
    {
        throw new Error("resource");
    }
    return verify(await stream(response.body, asset.size, part, report), asset.hash);
}

export async function readAsset(asset: Asset, part: Part, report: Report, request: typeof fetch)
{
    return download(await request(asset.url, { cache: "force-cache", credentials: "omit", redirect: "error", signal: AbortSignal.timeout(limit) }), asset, part, report);
}
