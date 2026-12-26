const algorithm = "SHA-256";

function hex(byte: number)
{
    return byte.toString(16).padStart(2, "0");
}

export async function digest(bytes: Uint8Array<ArrayBuffer>)
{
    return Array.from(new Uint8Array(await crypto.subtle.digest(algorithm, bytes)), hex).join("");
}

export function checksum(text: string)
{
    return digest(new TextEncoder().encode(text));
}
