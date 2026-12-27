import { execute } from "../browser/photo/inference/network";
import type { Event, Job, Progress } from "../browser/photo/task/protocol";

function send(event: Event)
{
    self.postMessage(event);
}

function update(value: Progress)
{
    send({ kind: "progress", value });
}

function fail(reason: unknown)
{
    if (process.env.NODE_ENV === "development")
    {
        console.error(reason);
    }
    if (reason instanceof RangeError || reason instanceof WebAssembly.RuntimeError || reason instanceof DOMException)
    {
        return send({ kind: "failure", error: "memory" });
    }
    send({ kind: "failure", error: reason instanceof Error ? reason.message : String(reason) });
}

self.onmessage = (message: MessageEvent<Job>) => execute(message.data, update).then(send, fail);
