import { buf } from "crc-32";
import { PNG } from "../../../core/photo/input/limits";
import type { ExportOptions } from "../../../core/preferences/preset/output";

const afterHeader = 33;
const word = Uint32Array.BYTES_PER_ELEMENT;
const encoder = new TextEncoder();
const tag = encoder.encode("iTXt");

function pack(bytes: Uint8Array<ArrayBuffer>, data: Uint8Array)
{
    const view = new DataView(bytes.buffer);
    view.setUint32(0, data.length);
    bytes.set(tag, word);
    bytes.set(data, word + tag.length);
    view.setUint32(bytes.length - word, buf(bytes.subarray(word, bytes.length - word)));
    return bytes;
}

function chunk(keyword: string, value: string): BlobPart
{
    const data = encoder.encode(keyword + "\x00\x00\x00\x00\x00" + value);
    return pack(new Uint8Array(data.length + tag.length + word * 2), data);
}

export function metadata(blob: Blob, { title, author, copyright }: ExportOptions)
{
    const fields = Object.entries({ Title: title, Author: author, Copyright: copyright }).filter(([, text]) => text !== "");
    if (blob.type !== PNG || !fields.length)
    {
        return blob;
    }
    return new Blob([blob.slice(0, afterHeader), ...fields.map(([key, text]) => chunk(key, text)), blob.slice(afterHeader)], { type: PNG });
}
