import { createRoot, type Root } from "react-dom/client";
import { expect, test, vi, beforeEach, afterEach } from "vitest";
import Workspace from "../../studio/workspace";
import { default as panelText } from "../../app/page";
import { empty, disk } from "../../browser/preferences/storage/vault";
import { Session } from "../../browser/photo/task/session";
import { vi as words } from "../../studio/shared/language/vi";
import { createPreset, defaults } from "../../core/preferences/preset/schema";
import { qrImage } from "../../browser/preferences/sharing/codec";
import { click, config, confirm, dialog, drag, element, fill, gear, model, paste, pause, photo, presets, primary, qr, saved, upload, visible } from "../support/browser/dom";
import { deliver, inspected, modelFile, picture, stage, TestWorker } from "../support/browser/worker";

const rootNode = document.createElement("div");
const suite: { root?: Root } = {};
const fileJson = '.panel input[accept^=".json"]';
const fileQr = '.panel input[accept^="image"]';
const saveButton = ".save-wrap button";
const scanButton = ".wrap button";
const title = "#preset-title";
const invalid = new File(["{"], "broken.json");
const shared = createPreset("Poster", { ...defaults, invert: true });
const custom = createPreset("Model", { ...defaults, model: inspected.model });

function fakeStorage()
{
    vi.spyOn(disk, "read").mockResolvedValue(undefined);
    vi.spyOn(disk, "write").mockResolvedValue(undefined);
}

async function mount()
{
    document.body.append(rootNode);
    suite.root = createRoot(rootNode);
    suite.root.render(<Workspace worker="/worker" illustration="/collage.webp"/>);
    await visible(".drop");
    await pause();
}

function setup()
{
    vi.stubGlobal("Worker", TestWorker);
    TestWorker.failure = undefined;
    fakeStorage();
}

function teardown()
{
    suite.root?.unmount();
    suite.root = undefined;
    rootNode.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
}

beforeEach(setup);
afterEach(teardown);

async function workspace()
{
    await mount();
    expect(panelText().props.illustration).toContain("collage.webp");
    await click(".actions button");
    expect(document.documentElement.dataset.theme).toBe("light");
    await click(".drop .pick");
    await upload(primary);
    document.dispatchEvent(new ClipboardEvent("paste"));
    await paste();
    await paste(invalid);
    await drag(".drop", "dragover");
    expect(element(".drop").classList.contains("over")).toBe(true);
    await drag(".drop", "dragleave");
    await drag(".drop", "drop");
    await drag(".drop", "drop", photo);
    expect(TestWorker.current.request!.kind).toBe("photo");
    await stage("runtime", 1024);
    expect(element(".readout").textContent).toContain("MB");
    await paste(photo);
    await stage("predict");
    expect(element("progress").getAttribute("value")).toBe("62");
    await stage("complete");
    await click(".status button");
    expect(TestWorker.current.terminated).toBe(true);
    await paste(photo);
    await deliver(picture());
    expect(element(".details").textContent).toContain("10");
    expect((await drag(".canvas img", "dragstart")).getData("DownloadURL")).toContain("still-cutout.png");
    expect((await drag(".exports a", "dragstart")).getData("DownloadURL")).toContain("still-cutout.png");
    await click(".compare");
    expect(element(".canvas img").getAttribute("draggable")).toBe("false");
    await click(".compare");
    await click(".exports button");
    await click(gear);
    await click(confirm);
    expect(element(".canvas")).toBeTruthy();
    await click(gear);
    await click(".toggle input");
    await click(confirm);
    expect(element(".waiting")).toBeTruthy();
    await deliver({ ...picture(), blob: new Blob([new Uint8Array(1024 * 1024)]) });
    expect(element(".details").textContent).toContain("1.00 MB");
    await click(".clear");
    expect(element(".drop")).toBeTruthy();
}

async function faults()
{
    vi.mocked(disk.read).mockRejectedValueOnce(new Error("quota"));
    await mount();
    expect(element('[role="alert"]').innerText).toContain(words.storage);
    await click(".alert button");
    vi.mocked(disk.write).mockRejectedValueOnce(new Error("quota"));
    await click(".actions button");
    await vi.waitFor(() => expect(element(".alert")?.textContent).toContain(words.storage));
    await click(".alert button");
    await upload(primary, invalid);
    expect(element(".alert").innerText).toContain("JPG");
    TestWorker.failure = "denied";
    await upload(primary, photo);
    expect(element(".alert").innerText).toContain("WASM");
    TestWorker.failure = undefined;
    await upload(primary, photo);
    TestWorker.current.onerror();
    await pause();
    expect(element(".alert")).toBeTruthy();
    await upload(primary, photo);
    TestWorker.current.onmessageerror();
    await pause();
    expect(element(".alert")).toBeTruthy();
    await upload(primary, photo);
    await deliver({ kind: "failure", error: "size" });
    expect(element(".alert").innerText).toContain("32");
    await upload(primary, photo);
    await deliver(inspected);
    expect(element(".alert").innerText).toContain("WASM");
    expect(element(".drop")).toBeTruthy();
}

async function settings()
{
    await mount();
    await click(gear);
    await paste(photo);
    await click(".segments button:last-child");
    await click(".block:last-child .segments button:last-child");
    expect(element(".block:last-child small").innerText).toContain(words.twoPass);
    await fill("input[type=range]", "27");
    expect(element("output").textContent).toBe("27%");
    await click("footer .text-btn");
    expect(element("output").textContent).toBe("50%");
    await upload(model);
    TestWorker.failure = new Error("denied");
    await upload(model, modelFile);
    expect(element(".notice").innerText).toContain("WASM");
    TestWorker.failure = undefined;
    await upload(model, modelFile);
    await stage("weights", 20);
    await stage("predict");
    expect(element(".status").innerText).toContain(words.check);
    await click(".status button");
    await upload(model, modelFile);
    await deliver({ kind: "failure", error: "shape" });
    expect(element(".notice").innerText).toContain("NCHW");
    await upload(model, modelFile);
    await deliver(picture());
    await upload(model, modelFile);
    await deliver(inspected);
    await fill(".field select", "unit");
    await fill(".block select", "");
    expect(element(".field")).toBeNull();
    await fill(".block select", inspected.model.hash);
    await click(".row .icon");
    expect(element(".field")).toBeNull();
    await click(confirm);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(disk.write).toHaveBeenCalled();
    await click(gear);
    await click(".panel-top button");
    await click(gear);
    await click(dialog);
    expect(element(dialog)).toBeNull();
}

async function library()
{
    await mount();
    await click(gear);
    await click(presets);
    await click(saveButton);
    expect(element(".notice").innerText).toContain(words.invalidName);
    await fill(title, "Poster");
    await click(saveButton);
    expect(element(saved).textContent).toContain("Poster");
    expect(element(saveButton).textContent).toContain(words.replace);
    await click(qr);
    await visible(".qr img");
    expect(element(".qr img").getAttribute("src")).toContain("data:image/png");
    await click(qr);
    expect(element(".qr")).toBeNull();
    await click(saved);
    vi.mocked(disk.write).mockRejectedValueOnce(new Error("quota"));
    await click(saveButton);
    await vi.waitFor(() => expect(element(".notice").textContent).toContain(words.storage));
    vi.mocked(disk.write).mockRejectedValueOnce(new Error("denied"));
    await click(".saved .icon");
    expect(element(saved)).toBeNull();
    expect(element(".notice").textContent).toContain(words.storage);
    await click(saveButton);
    await visible(saved);
    await click(".saved .icon");
    expect(element(saved)).toBeNull();
    await upload(fileJson);
    await upload(fileJson, invalid);
    expect(element(".notice").innerText).toContain(words.invalid);
    await upload(fileJson, new File([JSON.stringify(custom)], "custom.json"));
    expect(element("footer .primary").hasAttribute("disabled")).toBe(true);
    await click(config);
    expect(element("footer").innerText).toContain("paper.onnx");
    await click(presets);
    await upload(fileQr, new File([await (await fetch("/collage.webp")).blob()], "no.webp", { type: "image/webp" }));
    await vi.waitFor(() => expect(element(".notice")?.textContent).toContain(words.invalid));
    await upload(fileQr, new File([await (await fetch(await qrImage(shared))).blob()], "code.png", { type: "image/png" }));
    await vi.waitFor(() => expect(element(".notice")?.textContent).toContain(words.imported));
    expect(element("footer .primary").hasAttribute("disabled")).toBe(false);
    await click(confirm);
    expect(element(dialog)).toBeNull();
}

async function camera()
{
    await mount();
    await click(gear);
    await click(presets);
    vi.spyOn(navigator.mediaDevices, "getUserMedia").mockRejectedValueOnce(new Error("blocked"));
    await click(scanButton);
    expect(element(".notice").textContent).toContain(words.camera);
    const stop = vi.fn();
    const stream = new MediaStream();
    vi.spyOn(stream, "getTracks").mockReturnValue([{ stop } as unknown as MediaStreamTrack]);
    vi.mocked(navigator.mediaDevices.getUserMedia).mockResolvedValue(stream);
    vi.spyOn(HTMLVideoElement.prototype, "play").mockResolvedValue(undefined);
    await click(scanButton);
    await click(".camera button");
    expect(stop).toHaveBeenCalled();
    await click(scanButton);
    await vi.waitFor(() => expect(element(".notice")?.textContent).toContain(words.camera));
    await click(scanButton);
    await click(config);
    expect(element(".camera")).toBeNull();
}

function unlimited()
{
    vi.useFakeTimers();
    const fail = vi.fn();
    const job = new Session("/worker", { kind: "photo", file: photo, settings: empty.profile.current, weights: null }, { report: vi.fn(), done: vi.fn(), fail });
    vi.runAllTimers();
    vi.useRealTimers();
    expect(fail).not.toHaveBeenCalled();
    job.cancel();
    expect(TestWorker.current.terminated).toBe(true);
}

async function durable()
{
    const write = Promise.withResolvers<void>();
    vi.mocked(disk.write).mockReturnValueOnce(write.promise);
    await mount();
    await click(gear);
    await click(".toggle input");
    await click(confirm);
    expect(element(".panel").getAttribute("aria-busy")).toBe("true");
    write.resolve();
    await vi.waitFor(() => expect(element(dialog)).toBeNull());
    expect(disk.write).toHaveBeenCalledOnce();
}

test("keeps settings open until the storage transaction finishes", durable);
test("uses the desktop editor and cancels without leaking a worker", workspace);
test("lets users recover after I/O and worker errors", faults);
test("validates custom weights and edits the configuration", settings);
test("saves, exports and imports presets", library);
test("recovers from camera denial or a stopped stream", camera);
test("keeps large jobs alive until explicitly cancelled", unlimited);
