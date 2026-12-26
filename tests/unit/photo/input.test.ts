import { expect, test } from "vitest";
import { checkPhoto, checkDimensions, outputName, MAX_PHOTO_BYTES, MAX_EDGE, MAX_PIXELS, PNG } from "../../../core/photo/input/limits";
import { message, vi } from "../../../studio/shared/language/vi";
import { dragFile } from "../../../studio/photo/export/preview";

function validate(size: number, type = PNG)
{
    return checkPhoto({ type, size } as File);
}

test("accepts exact file limit", () => expect(validate(MAX_PHOTO_BYTES)).toBeUndefined());
test("rejects non raster uploads", () => expect(() => validate(1, "image/svg+xml")).toThrow("format"));
test("rejects oversized uploads", () => expect(() => validate(MAX_PHOTO_BYTES + 1)).toThrow("size"));
test("rejects empty uploads", () => expect(() => validate(0)).toThrow("empty"));
test("allows exact pixel limit", () => expect(checkDimensions({ width: MAX_EDGE, height: MAX_PIXELS / MAX_EDGE })).toBeUndefined());
test("rejects empty bitmaps", () => expect(() => checkDimensions({ width: 0, height: 1 })).toThrow("decode"));
test("rejects wide bitmaps", () => expect(() => checkDimensions({ width: MAX_EDGE + 1, height: 1 })).toThrow("dimensions"));
test("rejects oversized bitmaps", () => expect(() => checkDimensions({ width: MAX_EDGE, height: MAX_PIXELS / MAX_EDGE + 1 })).toThrow("dimensions"));
test("handles empty base names", () => expect(outputName(".png")).toBe("image-cutout.png"));
test("does not expose arbitrary exception text", () => expect(message("__proto__")).toBe(vi.error));
test("recognizes decode errors", () => expect(message("decode")).toContain("\u1ea3nh"));

function checkDrag(values: Map<string, string>)
{
    dragFile({ setData: values.set.bind(values) } as unknown as DataTransfer, { source: new File([], "a:b.JPG"), width: 1, height: 1, url: "blob:image", original: "blob:input" });
    expect(values.get("DownloadURL")).toBe("image/png:a_b-cutout.png:blob:image");
    expect(values.get("text/uri-list")).toBe("blob:image");
}

test("drags the sanitized PNG, not the original", () => checkDrag(new Map()));
