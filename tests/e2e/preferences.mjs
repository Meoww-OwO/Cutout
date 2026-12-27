import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PNG } from "pngjs";

const gear = ".actions button:last-child";
const apply = "footer .primary";
const save = ".exports a";
const output = "[data-tab=output]";
const data = { imageIndex: 1, inputLayout: "nhwc", outputIndex: 1, outputLayout: "nhwc", activation: "probability", channel: 2, inputs: [{ name: "gain", type: "f32", shape: [1], values: [0.5] }, { name: "index", type: "i32", shape: [], values: [0] }] };

async function palette(page, color)
{
    const selector = color === "dark" ? ".lucide-moon" : ".lucide-sun";
    const paper = color === "dark" ? "rgb(17, 17, 17)" : "rgb(255, 255, 255)";
    await page.locator(".actions " + selector).waitFor();
    assert.equal(await page.locator("html").getAttribute("data-theme"), color);
    assert.equal(await page.locator("html").evaluate(node => getComputedStyle(node).backgroundColor), paper);
    assert.equal(await page.locator("dialog").evaluate(node => getComputedStyle(node).backgroundColor), paper);
}

export async function preferences(page, language)
{
    assert.equal(await page.locator("html").getAttribute("lang"), language);
    assert.equal(await page.locator(".caption").count(), 0);
    await page.locator(gear).click();
    await palette(page, "light");
    await page.emulateMedia({ colorScheme: "dark" });
    await palette(page, "dark");
    await page.locator("[data-choice=light]").click();
    await palette(page, "light");
    await page.keyboard.press("Escape");
    await page.locator("dialog").waitFor({ state: "detached" });
    await page.locator(".actions button").first().click();
    await page.locator(gear).click();
    assert.equal(await page.locator("[data-choice=dark]").getAttribute("aria-pressed"), "true");
    await page.locator("[data-choice=system]").click();
    await page.emulateMedia({ colorScheme: "light" });
    await palette(page, "light");
    for (const code of ["es", "vi", "ja", "en", "auto"])
    {
        await page.locator("select[name=language]").selectOption(code);
        assert.equal(await page.locator("html").getAttribute("lang"), code === "auto" ? language : code);
        assert.ok(await page.locator(".tabs").evaluate(element => element.scrollWidth <= element.clientWidth));
    }
    await page.keyboard.press("Escape");
    await page.locator("dialog").waitFor({ state: "detached" });
}

async function profile(page, download)
{
    await page.locator(gear).click();
    await page.locator("details.advanced > summary").click();
    await page.locator("[name=normalization]").selectOption("unit");
    await page.locator("textarea").fill('{"channel":-1}');
    assert.ok(await page.locator(apply).isDisabled());
    await page.locator("textarea").fill(JSON.stringify(data));
    assert.equal(await page.locator("[name=channel]").inputValue(), "2");
    await page.locator('input[accept=".onnx"]').setInputFiles("tests/support/onnx/args.onnx");
    await page.waitForFunction(() => document.querySelector("select[name=model]").selectedOptions[0].textContent === "args.onnx");
    await page.locator(output).click();
    await page.locator("input[name=filename]").fill("{name}-export");
    await page.locator("input[name=width]").fill("200");
    await page.locator("input[name=author]").fill("T\u00e1c gi\u1ea3");
    await page.locator("[data-tab=presets]").click();
    const exported = await download(page, "a[download='cutout.json']");
    const config = JSON.parse(await readFile(await exported.path(), "utf8"));
    assert.deepEqual(config.settings.args, data);
    assert.equal(config.settings.output.width, 200);
    await page.locator(".equal button").first().click();
    const code = await download(page, ".qr a");
    await page.locator("footer .text-btn").click();
    await page.locator('.panel input[accept^="image"]').setInputFiles({ name: "args.png", mimeType: "image/png", buffer: await readFile(await code.path()) });
    await page.waitForFunction(() => document.querySelector("#preset-title").value.length > 0);
    await page.locator(apply).click();
    await page.locator("dialog").waitFor({ state: "detached" });
}

async function verify(page, download, drag, extension, type)
{
    await page.locator(save).waitFor();
    const file = await download(page, save);
    const filename = "sample-export." + extension;
    assert.equal(file.suggestedFilename(), filename);
    assert.ok((await page.locator(".canvas img").evaluate(drag)).startsWith("image/" + type + ":" + filename + ":blob:"));
    const bytes = await readFile(await file.path());
    if (type === "png")
    {
        const png = PNG.sync.read(bytes);
        assert.deepEqual([png.width, png.height], [200, 160]);
        assert.ok(bytes.includes(Buffer.from("iTXtAuthor\x00\x00\x00\x00\x00T\u00e1c gi\u1ea3")));
        assert.ok(png.data[3] < 255);
    }
    if (type === "jpeg")
    {
        assert.equal(bytes.readUInt16BE(0), 0xffd8);
    }
    if (type === "webp")
    {
        assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
    }
}

export async function customExport(page, sample, download, drag)
{
    await profile(page, download);
    await page.locator("main input").setInputFiles(sample);
    await verify(page, download, drag, "png", "png");
    for (const type of ["jpeg", "webp"])
    {
        await page.locator(gear).click();
        await page.locator(output).click();
        await page.locator("[data-format=" + type + "]").click();
        await page.locator(apply).click();
        await page.locator("dialog").waitFor({ state: "detached" });
        await verify(page, download, drag, type === "jpeg" ? "jpg" : "webp", type);
    }
    await page.locator(".clear").click();
}
