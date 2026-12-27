import { initSync, Segmenter, opacity, absolute } from "../../../dist/native/cutout.js";
import { runtime, weights } from "../../../dist/assets";
import { SCALES, defaults, modelName, type Settings } from "../../../core/preferences/preset/schema";
import { automatic, type ModelArgs } from "../../../core/preferences/preset/arguments";
import { checkPhoto } from "../../../core/photo/input/limits";
import { digest } from "../../shared/integrity/sha";
import { readAsset, stream } from "../loading/stream";
import { milestone, type Job, type Outcome, type Report } from "../task/protocol";
import { compose, pixels } from "./paint";

const rgbaChannels = 4;
type Network = { engine: Segmenter, settings: Settings, report: Report, args: Required<ModelArgs> };

function bind({ engine, args }: Network)
{
    engine.select(args.outputIndex, args.channel, args.outputLayout === "nhwc");
    engine.colors(args.bgr, args.mean, args.std);
    for (const input of args.inputs)
    {
        if (input.type === "i32")
        {
            engine.integers(input.name, input.shape, input.values);
        }
        else
        {
            engine.floats(input.name, input.shape, input.values);
        }
    }
}

function predict({ engine, settings, report }: Network, rgba: Uint8Array, reflected: boolean)
{
    report(milestone(reflected ? "refine" : "predict"));
    return engine.predict(rgba, SCALES.indexOf(settings.normalization), reflected);
}

function mask(network: Network, rgba: Uint8Array)
{
    const first = predict(network, rgba, false);
    const second = network.settings.quality === "fine" ? predict(network, rgba, true) : [];
    const { threshold, softness } = network.settings;
    if (network.args.activation === "minmax")
    {
        return opacity(first, second, threshold, softness);
    }
    return absolute(first, second, threshold, softness, network.args.activation === "sigmoid");
}

async function cut(source: ImageBitmap, network: Network, name: string)
{
    try
    {
        const values = mask(network, pixels(source, network.engine));
        return await compose(source, { width: network.engine.mask_width, height: network.engine.mask_height }, values, network.settings, name, network.report);
    }
    finally
    {
        source.close();
    }
}

async function decode(file: File)
{
    try
    {
        return await createImageBitmap(file);
    }
    catch
    {
        throw new Error("decode");
    }
}

async function analyze(network: Network, job: Job, hash: string): Promise<Outcome>
{
    const { engine } = network;
    try
    {
        bind(network);
        if (job.kind === "inspect")
        {
            predict(network, new Uint8Array(engine.width * engine.height * rgbaChannels), false);
            return { kind: "model", model: modelName(job.weights, hash), width: engine.width, height: engine.height };
        }
        checkPhoto(job.file);
        return await cut(await decode(job.file), network, job.file.name);
    }
    finally
    {
        engine.free();
    }
}

async function load(job: Job, report: Report, bytes: Uint8Array<ArrayBuffer>, hash: string)
{
    const settings = job.settings ?? defaults;
    const args = { ...automatic, ...settings.args };
    if (job.kind === "photo" && settings.model && settings.model.hash !== hash)
    {
        throw new Error("model");
    }
    report(milestone("load"));
    const engine = Segmenter.open(bytes, args.imageIndex, args.inputWidth, args.inputHeight, args.inputLayout === "nhwc");
    return analyze({ engine, settings, report, args }, job, hash);
}

async function custom(job: Job, report: Report, bytes: Uint8Array<ArrayBuffer>)
{
    return load(job, report, bytes, await digest(bytes));
}

export async function execute(job: Job, report: Report)
{
    initSync({ module: await readAsset(runtime, "runtime", report, fetch) });
    if (job.kind === "photo" && !job.settings.model)
    {
        return load(job, report, await readAsset(weights, "weights", report, fetch), weights.hash);
    }
    if (!job.weights)
    {
        throw new Error("model");
    }
    if (job.weights.size === 0)
    {
        throw new Error("empty");
    }
    return custom(job, report, await stream(job.weights.stream(), job.weights.size, "weights", report));
}
