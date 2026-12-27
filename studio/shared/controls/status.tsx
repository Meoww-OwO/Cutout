import { Check, CircleDashed, LoaderCircle, X } from "lucide-react";
import type { Progress, Stage } from "../../../browser/photo/task/protocol";
import { steps } from "../../../browser/photo/task/protocol";
import { useContext } from "react";
import { LocaleContext } from "../language/locale";

const mb = 1000000;
const digits = 2;

function size(value: number)
{
    return (value / mb).toFixed(digits);
}

function line(progress: Progress, stage: Stage, name: string, next: Stage)
{
    return indicator(name, progress.percent >= steps[next] ? Check : progress.percent >= steps[stage] ? LoaderCircle : CircleDashed);
}

function indicator(name: string, Icon: typeof Check)
{
    return <span><Icon className={Icon === LoaderCircle ? "spin" : ""}/>{name}</span>;
}

export function Status({ progress, cancel, compact = false }: { progress: Progress, cancel: () => void, compact?: boolean })
{
    const copy = useContext(LocaleContext);
    return <div className={compact ? "status compact" : "status"} role="status"><div className="status-row"><span>{compact && progress.stage === "predict" ? copy.check : copy.labels[progress.stage]}</span><strong>{progress.percent}%</strong></div><progress max="100" value={progress.percent} aria-label={copy.labels[progress.stage]}/><div className="readout">{progress.total > 0 ? size(progress.bytes) + " / " + size(progress.total) + " MB" : null}</div>{!compact && <div className="status-stages">{line(progress, "runtime", "WASM", "weights")}{line(progress, "weights", copy.stepsModel, "load")}{line(progress, "predict", copy.stepsCut, "encode")}{line(progress, "encode", copy.stepsSave, "complete")}</div>}<button type="button" className="text-btn" onClick={cancel}><X/>{copy.cancel}</button></div>;
}
