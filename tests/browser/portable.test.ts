import { expect, test, vi } from "vitest";

async function launch()
{
    const mock = vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
    document.body.insertAdjacentHTML("beforeend", '<div id="root"></div><script id="art" type="text/plain">/collage.webp</script><script id="worker" type="text/plain"></script>');
    await import("../../entry/portable");
    await vi.waitFor(() => expect(document.documentElement.dataset.keyboard).toBe("command"));
    expect(document.querySelector("#root .artwork")?.getAttribute("src")).toBe("/collage.webp");
    mock.mockRestore();
}

test("mounts the portable editor with Mac shortcuts", launch);
