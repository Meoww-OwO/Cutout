import type { Settings, ModelRef } from "../../../core/preferences/preset/schema";

export type Job = { kind: "photo", file: File, settings: Settings, weights: File | null } | { kind: "inspect", weights: File, settings?: Settings };
export type Stage = "prepare" | "runtime" | "weights" | "load" | "predict" | "refine" | "compose" | "encode" | "complete";
export type Progress = { stage: Stage, percent: number, bytes: number, total: number };
export type Report = (progress: Progress) => void;
export type Output = { kind: "image", blob: Blob, name: string, width: number, height: number };
export type Inspection = { kind: "model", model: ModelRef, width: number, height: number };
export type Outcome = Output | Inspection;
export type Event = Outcome | { kind: "progress", value: Progress } | { kind: "failure", error: string };

export const steps: Record<Stage, number> = { prepare: 0, runtime: 2, weights: 23, load: 56, predict: 62, refine: 78, compose: 92, encode: 96, complete: 100 };
export function milestone(stage: Stage): Progress
{
    return { stage, percent: steps[stage], bytes: 0, total: 0 };
}
