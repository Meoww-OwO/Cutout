import { Component } from "react";
import { FolderOpen, Trash2, Monitor, Moon, Sun } from "lucide-react";
import { needsModel, QUALITIES, SCALES, THEMES, type ModelRef, type Settings, type Theme } from "../../../core/preferences/preset/schema";
import type { Progress } from "../../../browser/photo/task/protocol";
import { vi } from "../../shared/language/vi";
import { Status } from "../../shared/controls/status";

const themes = { system: Monitor, light: Sun, dark: Moon };
const scales = { imagenet: "ImageNet", unit: "RGB [0, 1]", signed: "RGB [-1, 1]" };
type Props = { theme: Theme, setTheme: (theme: Theme) => void, settings: Settings, update: (patch: Partial<Settings>) => void, installed: ModelRef | null, model: (file: File) => void, remove: () => void, progress?: Progress, cancel: () => void };

function segment<T extends string>(values: readonly T[], active: T, select: (choice: T) => void, icon?: Record<T, typeof Sun>)
{
    return <div className="segments">{values.map(choice => <button key={choice} type="button" aria-pressed={active === choice} onClick={() => select(choice)}>{symbol(choice, icon)}{vi[choice as keyof typeof vi]}</button>)}</div>;
}

function symbol<T extends string>(choice: T, icons?: Record<T, typeof Sun>)
{
    return renderIcon(icons?.[choice]);
}

function renderIcon(Icon?: typeof Sun)
{
    return Icon && <Icon/>;
}

export class Options extends Component<Props>
{
    private file(input: HTMLInputElement)
    {
        if (input.files?.length)
        {
            this.props.model(input.files[0]);
        }
        input.value = "";
    }

    private slider(key: "threshold" | "softness")
    {
        return <label className="range"><span>{vi[key]}<output>{this.props.settings[key]}%</output></span><input type="range" min="0" max="100" value={this.props.settings[key]} onChange={event => this.props.update({ [key]: event.target.valueAsNumber })}/></label>;
    }

    private selector({ installed, settings, update }: Props)
    {
        return <div className="row"><select aria-label={vi.model} value={settings.model?.hash ?? ""} onChange={event => update({ model: event.target.value ? installed : null, normalization: "imagenet" })}><option value="">{vi.builtin}</option>{installed && <option value={installed.hash}>{installed.name}</option>}{needsModel(settings, installed) && <option value={settings.model!.hash}>{vi.restore}</option>}</select>{installed && <button className="icon" title={vi.remove} aria-label={vi.remove} onClick={this.props.remove}><Trash2/></button>}</div>;
    }

    private inputs({ settings, update }: Props)
    {
        return <label className="field">{vi.normalization}<select value={settings.normalization} onChange={event => update({ normalization: event.target.value as Settings["normalization"] })}>{SCALES.map(option => <option value={option} key={option}>{option === "custom" ? vi.custom : scales[option]}</option>)}</select></label>;
    }

    private models()
    {
        return <div className="block"><h3>{vi.model}</h3>{this.selector(this.props)}{this.props.progress ? <Status progress={this.props.progress} compact cancel={this.props.cancel}/> : <label className="text-btn input-button"><FolderOpen/>{vi.addModel}<input type="file" accept=".onnx" aria-label={vi.addModel} onChange={event => this.file(event.target)}/></label>}<small>{vi.limits}</small>{this.props.settings.model ? this.inputs(this.props) : null}</div>;
    }

    private quality({ settings, update }: Props)
    {
        return <div className="block"><h3>{vi.quality}</h3>{segment(QUALITIES, settings.quality, quality => update({ quality }))}<small>{settings.quality === "fine" ? vi.twoPass : vi.singlePass}</small>{this.slider("threshold")}{this.slider("softness")}<label className="row toggle"><input type="checkbox" checked={settings.invert} onChange={event => update({ invert: event.target.checked })}/>{vi.invert}</label></div>;
    }

    render()
    {
        return <div className="controls"><div className="block"><h3>{vi.theme}</h3>{segment(THEMES, this.props.theme, this.props.setTheme, themes)}</div>{this.models()}{this.quality(this.props)}</div>;
    }
}
