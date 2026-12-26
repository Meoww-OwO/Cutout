import { expect, test, vi } from "vitest";
import { disk, empty, restore, save, type Workspace } from "../../../browser/preferences/storage/vault";

const workspace: Workspace = { profile: { ...empty.profile, theme: "dark" }, weights: null };
const storage = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn() }));
vi.mock("idb-keyval", () => storage);

test("starts empty", async () => expect(await restore(disk)).toEqual(empty));

async function interrupted()
{
    await save(disk, workspace);
    storage.get.mockResolvedValue(storage.set.mock.calls[0][1]);
    expect(await restore(disk)).toEqual(workspace);
    for (const reason of ["QuotaExceededError", "AbortError", "ReadOnlyError", "UnknownError"])
    {
        storage.set.mockRejectedValueOnce(new Error(reason));
        await expect(save(disk, empty)).rejects.toThrow(reason);
        expect(await restore(disk)).toEqual(workspace);
    }
    for (const text of ["", "{}", storage.set.mock.calls[0][1].text.replace("dark", "dbrk")])
    {
        storage.get.mockResolvedValueOnce({ ...storage.set.mock.calls[0][1], text });
        await expect(restore(disk)).rejects.toThrow("integrity");
        expect(await restore(disk)).toEqual(workspace);
    }
}

test("recovers from interruption and detects damaged records", interrupted);
