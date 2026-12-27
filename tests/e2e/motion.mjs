import assert from "node:assert/strict";

const gear = ".actions button:last-child";
const reduced = { reducedMotion: "reduce" };
const normal = { reducedMotion: "no-preference" };
const detached = { state: "detached" };

async function drag(page, type)
{
    const dataTransfer = await page.evaluateHandle(() => new DataTransfer());
    await page.locator(".drop").dispatchEvent(type, { dataTransfer });
    await dataTransfer.dispose();
}

function aligned()
{
    const groups = Array.from(document.querySelectorAll(".tabs, .segments"));
    return groups.length > 0 && groups.every(group =>
    {
        const marker = group.querySelector(".selection")?.getBoundingClientRect();
        const target = group.querySelector("[aria-pressed=true]").getBoundingClientRect();
        return marker && Math.abs(marker.x - target.x) < 1 && Math.abs(marker.width - target.width) < 1;
    });
}

async function reducedMotion(page)
{
    await drag(page, "dragover");
    await page.waitForFunction(() => document.getAnimations().some(animation => animation.animationName === "march"));
    await page.emulateMedia(reduced);
    await page.waitForFunction(() => !document.querySelector(".frame").getAnimations({ subtree: true }).length);
    await drag(page, "dragleave");
    await page.locator(gear).click();
    await page.locator("[data-tab=output]").click();
    await page.locator("[data-format=webp]").click();
    assert.equal(await page.locator(".segments [aria-pressed=true]").getAttribute("data-format"), "webp");
    assert.equal(await page.locator(".segments .selection").isVisible(), false);
    assert.equal(await page.locator("dialog").evaluate(panel => panel.getAnimations({ subtree: true }).length), 0);
    await page.keyboard.press("Escape");
    await page.locator("dialog").waitFor(detached);
    await page.emulateMedia(normal);
}

async function rapidTabs(page)
{
    await page.locator(gear).focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(aligned);
    await page.locator("dialog").evaluate(node => Promise.all(node.getAnimations().map(animation => animation.finished)));
    const start = await page.locator(".tabs").boundingBox();
    for (const name of ["output", "config", "presets", "output"])
    {
        await page.locator("[data-tab=" + name + "]").evaluate(button => button.click());
    }
    await page.locator("[data-format=jpeg]").evaluate(button => button.click());
    await page.waitForFunction(aligned);
    assert.equal((await page.locator(".tabs").boundingBox()).y, start.y);
    assert.equal(await page.locator(".tabs [aria-pressed=true]").getAttribute("data-tab"), "output");
    await page.keyboard.press("Escape");
    await page.locator("dialog").waitFor(detached);
    assert.ok(await page.locator(gear).evaluate(button => document.activeElement === button));
}

export async function motion(page)
{
    await reducedMotion(page);
    await rapidTabs(page);
    await page.evaluate(() =>
    {
        const seen = new Set();
        document.addEventListener("transitionrun", event =>
        {
            if (event.target.matches(".original, .seam"))
            {
                seen.add(event.propertyName);
            }
        });
        window.reveal = seen;
    });
}

export async function reveal(page)
{
    await page.waitForFunction(() => window.reveal.has("clip-path") && window.reveal.has("transform"));
    for (const active of [true, false, true, false])
    {
        await page.locator(".compare").evaluate(button => button.click());
        assert.equal(await page.locator(".canvas").getAttribute("data-before"), String(active));
    }
    await page.emulateMedia(reduced);
    await page.locator(".compare").click();
    const style = await page.locator(".original").evaluate(node => getComputedStyle(node).transitionDuration);
    assert.equal(style, "0s");
    await page.locator(".compare").click();
    assert.equal(await page.locator(".canvas img").getAttribute("draggable"), "true");
    await page.emulateMedia(normal);
}
