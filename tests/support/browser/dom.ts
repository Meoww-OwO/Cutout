import { expect, vi } from "vitest";

export const dialog = "dialog";
export const gear = ".actions button:last-child";
export const config = ".tabs button:first-of-type";
export const presets = ".tabs button:last-child";
export const confirm = "footer .primary";
export const model = 'input[accept=".onnx"]';
export const primary = "main input";
export const saved = ".saved .select-preset";
export const qr = ".equal button";
export const photo = new File(["photo"], "still.webp", { type: "image/webp" });

export function element<T extends HTMLElement = HTMLElement>(selector: string)
{
    return document.querySelector<T>(selector)!;
}

export function pause()
{
    return new Promise<void>(resolve => setTimeout(resolve, 12));
}

export function visible(selector: string)
{
    return vi.waitFor(() => expect(element(selector)).toBeTruthy());
}

export async function click(selector: string)
{
    expect(element(selector), selector).toBeTruthy();
    element(selector).click();
    await pause();
}

export async function fill(selector: string, value: string)
{
    const input = element<HTMLInputElement>(selector);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await pause();
}

export function transfer(file?: File)
{
    const items = new DataTransfer();
    if (file)
    {
        items.items.add(file);
    }
    return items;
}

export async function upload(selector: string, file?: File)
{
    const input = element<HTMLInputElement>(selector);
    input.files = transfer(file).files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await pause();
}

export async function paste(file?: File)
{
    document.dispatchEvent(new ClipboardEvent("paste", { clipboardData: transfer(file) }));
    await pause();
}

export async function drag(selector: string, type: string, file?: File)
{
    const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: transfer(file) });
    element(selector).dispatchEvent(event);
    await pause();
    return event.dataTransfer!;
}
