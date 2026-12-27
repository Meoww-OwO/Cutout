import { expect, test, vi } from "vitest";
import { milestone } from "../../../browser/photo/task/protocol";
import type { Job, Report } from "../../../browser/photo/task/protocol";

const fake = vi.hoisted(() => vi.fn());
vi.mock("../../../browser/photo/inference/network", () => ({ execute: fake }));

async function relay()
{
    vi.stubGlobal("self", { postMessage: vi.fn() });
    await import("../../../entry/worker");
    const report = milestone("predict");
    fake.mockImplementationOnce((_: Job, progress: Report) => reportAndFinish(progress));
    fake.mockRejectedValueOnce(new Error("memory"));
    fake.mockRejectedValueOnce("onnx");
    for (const code of ["model", "memory", "onnx"])
    {
        await self.onmessage!.call(self, new MessageEvent("message", { data: {} }));
        expect(self.postMessage).toHaveBeenLastCalledWith(code === "model" ? { kind: code } : { kind: "failure", error: code });
    }
    expect(self.postMessage).toHaveBeenCalledWith({ kind: "progress", value: report });
    vi.stubEnv("NODE_ENV", "development");
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    fake.mockRejectedValueOnce("diagnostic");
    await self.onmessage!.call(self, new MessageEvent("message"));
    expect(log).toHaveBeenCalledWith("diagnostic");
    log.mockRestore();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
}

async function reportAndFinish(progress: Report)
{
    progress(milestone("predict"));
    return { kind: "model" };
}

test("relays progress, results and typed errors", relay);

async function resources()
{
    vi.stubGlobal("self", { postMessage: vi.fn() });
    vi.resetModules();
    await import("../../../entry/worker");
    for (const reason of [new RangeError(), new WebAssembly.RuntimeError(), new DOMException()])
    {
        fake.mockRejectedValueOnce(reason);
        await self.onmessage!.call(self, new MessageEvent("message"));
        expect(self.postMessage).toHaveBeenLastCalledWith({ kind: "failure", error: "memory" });
    }
    vi.unstubAllGlobals();
}

test("reports allocation failures without leaking runtime messages", resources);
