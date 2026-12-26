import { PNG } from "pngjs";

const channels = 4;
const alpha = 3;
const opaque = 255;
const inset = 4;

function subject(index, length)
{
    return index >= length / inset && index < length - length / inset;
}

function paint(image, x, y, value)
{
    image.data.fill(value, (y * image.width + x) * channels, (y * image.width + x) * channels + alpha);
    image.data[(y * image.width + x) * channels + alpha] = opaque;
}

function render(image)
{
    for (let y = 0; y < image.height; ++y)
    {
        for (let x = 0; x < image.width; ++x)
        {
            paint(image, x, y, subject(x, image.width) && subject(y, image.height) ? opaque : 0);
        }
    }
    return { name: "sample.png", mimeType: "image/png", buffer: PNG.sync.write(image) };
}

export function picture(width, height)
{
    return render(new PNG({ width, height }));
}

export function mask(image, x, y)
{
    return image.data[(y * image.width + x) * channels + alpha];
}
