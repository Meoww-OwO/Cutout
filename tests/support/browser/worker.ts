import type { Event, Inspection, Job, Output, Stage } from "../../../browser/photo/task/protocol";
import { milestone } from "../../../browser/photo/task/protocol";
import { pause } from "./dom";

export const modelFile = new File(["model"], "paper.onnx");
export const inspected: Inspection = { kind: "model", model: { name: "paper.onnx", hash: "d".repeat(64) }, width: 2, height: 2 };

export function picture(): Output
{
    return { kind: "image", name: "still-cutout.png", blob: new Blob(["x"], { type: "image/png" }), width: 10, height: 20 };
}

export class TestWorker
{
    static current: TestWorker;
    static failure?: unknown;
    terminated = false;
    request?: Job;
    onmessage!: (message: { data: Event }) => void;
    onerror!: () => void;
    onmessageerror!: () => void;

    constructor()
    {
        if (TestWorker.failure)
        {
            throw TestWorker.failure;
        }
        TestWorker.current = this;
    }

    postMessage(job: Job)
    {
        this.request = job;
    }

    terminate()
    {
        this.terminated = true;
    }
}

export async function deliver(event: Event)
{
    TestWorker.current.onmessage({ data: event });
    await pause();
}

export function stage(name: Stage, total = 0)
{
    return deliver({ kind: "progress", value: { ...milestone(name), total } });
}
