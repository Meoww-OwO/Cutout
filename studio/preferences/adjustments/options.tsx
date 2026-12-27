import { Component } from "react";
import { FolderOpen, Trash2, Monitor, Moon, Sun, Languages } from "lucide-react";
import { needsModel, QUALITIES, SCALES, THEMES, LANGUAGES, type Language, type ModelRef, type Settings, type Theme } from "../../../core/preferences/preset/schema";
import type { Progress } from "../../../browser/photo/task/protocol";
import { LocaleContext, languages, type Copy } from "../../shared/language/locale";
import { Status } from "../../shared/controls/status";
import { Advanced, type Editor } from "./advanced";
import { Choices } from "./choices";
import { Slider } from "./fields";

const themes = { system: Monitor, light: Sun, dark: Moon };
const scales = { imagenet: "ImageNet", unit: "RGB [0, 1]", signed: "RGB [-1, 1]" };
export type Personalize = (theme: Theme, language: Language) => void;
type Props = Editor & { theme: Theme, language: Language, personalize: Personalize, settings: Settings, update: (patch: Partial<Settings>) => void, installed: ModelRef | null, model: (file: File) => void, remove: () => void, progress?: Progress, cancel: () => void };

export class Options extends Component<Props>
{
    static contextType = LocaleContext;
    declare context: Copy;

    private file(input: HTMLInputElement)
    {
        if (input.files?.length)
        {
            this.props.model(input.files[0]);
        }
        input.value = "";
    }

    private theme(choice: Theme, Icon: typeof Sun)
    {
        return <button type="button" key={choice} data-choice={choice} aria-pressed={choice === this.props.theme} onClick={() => this.props.personalize(choice, this.props.language)}><Icon/>{this.context[choice]}</button>;
    }

    private general({ theme, language, personalize }: Props)
    {
        return <div className="block"><h3>{this.context.theme}</h3><Choices value={theme}>{THEMES.map(choice => this.theme(choice, themes[choice]))}</Choices><label className="row language"><Languages/>{this.context.language}<select name="language" value={language} onChange={event => personalize(theme, event.target.value as Language)}>{LANGUAGES.map(code => <option key={code} value={code}>{code === "auto" ? this.context.automatic : languages[code]}</option>)}</select></label></div>;
    }

    private selector({ installed, settings, update, remove }: Props)
    {
        return <div className="row"><select name="model" aria-label={this.context.model} value={settings.model?.hash ?? ""} onChange={event => update({ model: event.target.value ? installed : null, normalization: "imagenet", args: {} })}><option value="">{this.context.builtin}</option>{installed && <option value={installed.hash}>{installed.name}</option>}{needsModel(settings, installed) && <option value={settings.model!.hash}>{this.context.restore}</option>}</select>{installed && <button className="icon" title={this.context.remove} aria-label={this.context.remove} onClick={remove}><Trash2/></button>}</div>;
    }

    private inputs({ settings, update }: Props)
    {
        return <label className="field">{this.context.normalization}<select name="normalization" value={settings.normalization} onChange={event => update({ normalization: event.target.value as Settings["normalization"] })}>{SCALES.map(option => <option value={option} key={option}>{option === "custom" ? this.context.custom : scales[option]}</option>)}</select></label>;
    }

    private models({ progress, cancel, settings, raw, invalid, edit, update }: Props)
    {
        return <div className="block"><h3>{this.context.model}</h3>{this.selector(this.props)}{progress ? <Status progress={progress} compact cancel={cancel}/> : <label className="text-btn input-button"><FolderOpen/>{this.context.addModel}<input type="file" accept=".onnx" disabled={invalid} aria-label={this.context.addModel} onChange={event => this.file(event.target)}/></label>}{this.inputs(this.props)}<Advanced raw={raw} invalid={invalid} edit={edit} value={settings.args} set={args => update({ args })}/></div>;
    }

    private quality({ settings, update }: Props)
    {
        return <div className="block"><h3>{this.context.quality}</h3><Choices value={settings.quality}>{QUALITIES.map(quality => <button key={quality} type="button" aria-pressed={settings.quality === quality} onClick={() => update({ quality })}>{this.context[quality]}</button>)}</Choices><small>{settings.quality === "fine" ? this.context.twoPass : this.context.singlePass}</small><Slider label={this.context.threshold} value={settings.threshold} change={threshold => update({ threshold })}/><Slider label={this.context.softness} value={settings.softness} change={softness => update({ softness })}/><label className="row toggle"><input name="invert" type="checkbox" checked={settings.invert} onChange={event => update({ invert: event.target.checked })}/>{this.context.invert}</label></div>;
    }

    render()
    {
        return <div className="controls">{this.general(this.props)}{this.models(this.props)}{this.quality(this.props)}</div>;
    }
}
