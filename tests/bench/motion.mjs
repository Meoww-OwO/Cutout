import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { picture } from "../support/runner/photo.mjs";

const path = process.argv[2] ?? "dist/Cutout.html";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--enable-precise-memory-info"] });
const desktop = { width: 1440, height: 900 };
const mobile = { width: 375, height: 812 };
const gear = ".actions button:last-child";
const tabSequence = ["output", "presets", "config"].map(tab => "[data-tab=" + tab + "]");
const unit = 1000;
const mib = 1024 * 1024;
const cadence = 160;
const repeats = 18;

async function frames({ selectors, count, interval })
{
    const times = [];
    const heap = [];
    const tick = () => new Promise(resolve => requestAnimationFrame(resolve));
    const start = await tick();
    for (let index = 0; index < count; ++index)
    {
        document.querySelector(selectors[index % selectors.length]).click();
        const deadline = start + (index + 1) * interval;
        do
        {
            times.push(await tick());
            heap.push(performance.memory.usedJSHeapSize);
        }
        while (times.at(-1) < deadline);
    }
    return { intervals: times.map((value, index) => value - (times[index - 1] ?? start)), peak: Math.max(...heap) };
}

async function measure(page, name, selectors)
{
    await page.evaluate(frames, { selectors, count: 6, interval: cadence });
    const { intervals, peak } = await page.evaluate(frames, { selectors, count: repeats, interval: cadence });
    const n = intervals.length;
    const rate = n * unit / intervals.reduce((total, gap) => total + gap, 0);
    intervals.sort((a, b) => a - b);
    const summary = [intervals[Math.floor(n / 2)], intervals[Math.ceil(n * 0.99) - 1], intervals.at(-1), rate, peak / mib];
    process.stdout.write([name, n, ...summary.map(value => value.toFixed(2))].join(" | ") + "\n");
}

async function scenario(viewport)
{
    const page = await browser.newPage({ viewport, offline: true, colorScheme: "light", reducedMotion: "no-preference" });
    const errors = [];
    page.on("pageerror", error => errors.push(error));
    try
    {
        await page.goto(pathToFileURL(path).href);
        await page.locator(gear).click();
        await measure(page, "tabs " + viewport.width, tabSequence);
        await page.keyboard.press("Escape");
        await page.locator("dialog").waitFor({ state: "detached" });
        await page.locator("main input").setInputFiles(picture(1200, 960));
        await page.locator(".compare").waitFor();
        await measure(page, "compare " + viewport.width, [".compare"]);
        assert.deepEqual(errors, []);
    }
    finally
    {
        await page.close();
    }
}

try
{
    process.stdout.write("Chromium " + browser.version() + "\n");
    process.stdout.write("scene | frames | median ms | p99 ms | max ms | callbacks/s | peak JS MiB\n");
    await scenario(desktop);
    await scenario(mobile);
}
finally
{
    await browser.close();
}
