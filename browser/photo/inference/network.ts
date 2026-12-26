import { initSync, Segmenter, opacity } from "../../../dist/native/cutout.js";
import { runtime, weights } from "../../../dist/assets";
import { SCALES, MAX_MODEL_BYTES, modelName, type Settings } from "../../../core/preferences/preset/schema";
import { checkPhoto } from "../../../core/photo/input/limits";
import { digest } from "../../shared/integrity/sha";
import { readAsset, stream } from "../loading/stream";
import { milestone, type Job, type Outcome, type Report } from "../task/protocol";
import { compose, pixels } from "./paint";

const rgbaChannels = 4;

type Network = { engine: Segmenter, settings: Settings, report: Report };

function predict({ engine, settings, report }: Network, rgba: Uint8Array, reflected: boolean)
{
    report(milestone(reflected ? "refine" : "predict"));
    return engine.predict(rgba, SCALES.indexOf(settings.normalization), reflected);
}

function mask(network: Network, rgba: Uint8Array)
{
    return opacity(predict(network, rgba, false), network.settings.quality === "fine" ? predict(network, rgba, true) : [], network.settings.threshold, network.settings.softness);
}

async function cut(source: ImageBitmap, network: Network)
{
    try
    {
        return await compose(source, network.engine, mask(network, pixels(source, network.engine)), network.settings.invert, network.report);
    }
    finally
    {
        source.close();
    }
}

async function analyze(engine: Segmenter, job: Job, hash: string, report: Report): Promise<Outcome>
{
    try
    {
        if (job.kind === "inspect")
        {
            report(milestone("predict"));
            engine.predict(new Uint8Array(engine.width * engine.height * rgbaChannels), 0, false);
            return { kind: "model", model: modelName(job.weights, hash), width: engine.width, height: engine.height };
        }
        checkPhoto(job.file);
        return await cut(await createImageBitmap(job.file), { engine, report, settings: job.settings });
    }
    finally
    {
        engine.free();
    }
}

async function load(job: Job, report: Report, bytes: Uint8Array<ArrayBuffer>, hash: string)
{
    if (job.kind === "photo" && job.settings.model && job.settings.model.hash !== hash)
    {
        throw new Error("model");
    }
    report(milestone("load"));
    return analyze(new Segmenter(bytes), job, hash, report);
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
    if (job.weights.size === 0 || job.weights.size > MAX_MODEL_BYTES)
    {
        throw new Error("oversize");
    }
    return custom(job, report, await stream(job.weights.stream(), job.weights.size, "weights", report));
}
