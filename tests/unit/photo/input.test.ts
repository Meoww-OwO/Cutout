import { expect, test } from "vitest";
import { checkPhoto, checkDimensions, outputName, resize, PNG } from "../../../core/photo/input/limits";
import { message } from "../../../studio/shared/language/locale";
import { vi } from "../../../studio/shared/language/vi";
import { dragFile } from "../../../studio/photo/export/preview";

function validate(size: number, type = PNG)
{
    return checkPhoto({ type, size } as File);
}

test("does not cap local file size", () => expect(validate(Number.MAX_SAFE_INTEGER)).toBeUndefined());
test("rejects non raster uploads", () => expect(() => validate(1, "image/svg+xml")).toThrow("format"));
test("rejects empty uploads", () => expect(() => validate(0)).toThrow("empty"));
test("allows large and wide bitmaps", () => expect(checkDimensions({ width: 10001, height: 9000 })).toBeUndefined());
test("rejects empty bitmaps", () => expect(() => checkDimensions({ width: 0, height: 1 })).toThrow("decode"));
test("handles empty base names", () => expect(outputName(".png", "", "png")).toBe("image-cutout.png"));
test("does not expose arbitrary exception text", () => expect(message(vi, "__proto__")).toBe(vi.error));
test("recognizes decode errors", () => expect(message(vi, "decode")).toContain("\u1ea3nh"));

function checkDrag(values: Map<string, string>)
{
    dragFile({ setData: values.set.bind(values) } as unknown as DataTransfer, { source: new File([], "a:b.JPG"), name: "a_b-cutout.png", size: 100, type: PNG, width: 1, height: 1, url: "blob:image", original: "blob:input" });
    expect(values.get("DownloadURL")).toBe("image/png:a_b-cutout.png:blob:image");
    expect(values.get("text/uri-list")).toBe("blob:image");
}

test("drags the sanitized PNG, not the original", () => checkDrag(new Map()));

const frame = { width: 10000, height: 20000 };

test("uses original resolution by default", () => expect(resize(frame, { width: 0, height: 0 })).toEqual(frame));
test("scales a height-only request", () => expect(resize(frame, { width: 0, height: 200 })).toEqual({ width: 100, height: 200 }));
test("scales a width-only request", () => expect(resize(frame, { width: 50, height: 0 })).toEqual({ width: 50, height: 100 }));
test("sets explicit dimensions", () => expect(resize(frame, { width: 50, height: 99 })).toEqual({ width: 50, height: 99 }));
test("removes path characters and replaces name tokens literally", () => expect(outputName("hi$&:1.jpg", "{name}?", "jpeg")).toBe("hi$&_1_.jpg"));
test("uses a safe output name for dots", () => expect(outputName("file.png", "..", "webp")).toBe("image.webp"));
