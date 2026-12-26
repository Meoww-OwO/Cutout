import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { createPreset, defaults } from "../../core/preferences/preset/schema";
import { Presets } from "../../studio/preferences/sharing/presets";
import { vi as words } from "../../studio/shared/language/vi";
import { click, element, pause, qr, visible } from "../support/browser/dom";

const video = vi.hoisted(() => vi.fn());
const generate = vi.hoisted(() => vi.fn());
vi.mock("../../browser/preferences/sharing/camera", () => ({ fromVideo: video }));
vi.mock("../../browser/preferences/sharing/codec", () => ({ qrImage: generate, jsonLink: () => "data:application/json," }));
const camera = ".wrap button";
const stop = ".camera button";
const sample = createPreset("Camera", defaults);

function source()
{
    const tracks = new MediaStream();
    vi.spyOn(tracks, "getTracks").mockReturnValue([{ stop: vi.fn() } as unknown as MediaStreamTrack]);
    return tracks;
}

async function sequence()
{
    const chosen = vi.fn();
    const root = createRoot(document.body.appendChild(document.createElement("div")));
    const channel = source();
    const access = vi.spyOn(navigator.mediaDevices, "getUserMedia").mockResolvedValue(channel);
    vi.spyOn(HTMLVideoElement.prototype, "play").mockResolvedValue(undefined);
    root.render(<Presets title="Print" list={[]} settings={defaults} rename={vi.fn()} save={vi.fn()} choose={chosen}/>);
    await visible(qr);
    generate.mockRejectedValueOnce(new Error("quota"));
    await click(qr);
    expect(element(".notice").textContent).toContain(words.invalid);
    video.mockResolvedValueOnce(undefined).mockResolvedValueOnce(JSON.stringify(sample));
    await click(camera);
    await vi.waitFor(() => expect(chosen).toHaveBeenCalledWith(sample), { timeout: 3000 });
    expect(element(".camera")).toBeNull();
    const late = Promise.withResolvers<string>();
    video.mockReturnValueOnce(late.promise);
    await click(camera);
    await vi.waitFor(() => expect(video).toHaveBeenCalledTimes(3));
    await click(stop);
    late.resolve(JSON.stringify(sample));
    await pause();
    expect(chosen).toHaveBeenCalledTimes(1);
    const pending = Promise.withResolvers<MediaStream>();
    access.mockReturnValueOnce(pending.promise);
    await click(camera);
    await click(stop);
    pending.resolve(channel);
    await pause();
    expect(channel.getTracks()[0].stop).toHaveBeenCalledTimes(3);
    root.unmount();
    vi.restoreAllMocks();
}

test("ignores late frames and releases streams granted after close", sequence);
