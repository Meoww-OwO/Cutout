import { Component } from "react";
import { ChevronDown, RotateCcw } from "lucide-react";
import { automatic, activations, type ModelArgs } from "../../../core/preferences/preset/arguments";
import { LocaleContext, type Copy } from "../../shared/language/locale";
import { Dimension } from "./fields";

export type Editor = { raw: string, invalid: boolean, edit: (raw: string) => void };
type Props = Editor & { value: ModelArgs, set: (args: ModelArgs) => void };
type Index = "imageIndex" | "outputIndex" | "channel";
const example = { mean: [0.5, 0.5, 0.5], std: [0.5, 0.5, 0.5], inputs: [{ name: "gain", type: "f32", shape: [1], values: [1] }] };

export class Advanced extends Component<Props>
{
    static contextType = LocaleContext;
    declare context: Copy;

    private update(patch: ModelArgs)
    {
        this.props.set(Object.fromEntries(Object.entries({ ...this.props.value, ...patch }).filter(([, value]) => value !== undefined)));
    }

    private side(key: "inputWidth" | "inputHeight", label: string)
    {
        return <Dimension name={key} label={label} hint={String(automatic[key])} value={this.props.value[key] ?? 0} change={value => this.update({ [key]: value || undefined })}/>;
    }

    private index(key: Index)
    {
        return <Dimension name={key} label={this.context[key]} hint="0" value={this.props.value[key] ?? 0} change={value => this.update({ [key]: value })}/>;
    }

    private layout(key: "inputLayout" | "outputLayout")
    {
        return <label className="field">{this.context[key]}<select name={key} value={this.props.value[key] ?? automatic[key]} onChange={event => this.update({ [key]: event.target.value })}><option value="nchw">NCHW</option><option value="nhwc">NHWC</option></select></label>;
    }

    private input()
    {
        return <><div className="pair">{this.layout("inputLayout")}{this.layout("outputLayout")}</div><div className="pair">{this.side("inputWidth", this.context.width)}{this.side("inputHeight", this.context.height)}</div><div className="trio">{this.index("imageIndex")}{this.index("outputIndex")}{this.index("channel")}</div><small>{this.context.indexTip}</small></>;
    }

    private mask({ activation = automatic.activation, bgr = false }: ModelArgs)
    {
        return <><label className="field">{this.context.activation}<select name="activation" value={activation} onChange={event => this.update({ activation: event.target.value as ModelArgs["activation"] })}>{activations.map(key => <option key={key} value={key}>{this.context[key]}</option>)}</select></label><label className="row toggle"><input name="bgr" type="checkbox" checked={bgr} onChange={event => this.update({ bgr: event.target.checked })}/>{this.context.bgr}</label></>;
    }

    private editor({ raw, invalid, edit, set }: Props)
    {
        return <><label className="field">{this.context.customArgs}<textarea rows={6} name="args" spellCheck={false} autoCapitalize="off" autoCorrect="off" aria-invalid={invalid} value={raw} onChange={event => edit(event.target.value)}/></label>{invalid && <p role="alert">{this.context.argsError}</p>}<small>{this.context.argsTip}</small><details className="sample"><summary>{this.context.example}</summary><pre>{JSON.stringify(example, null, 2)}</pre></details><button type="button" className="text-btn reset-args" onClick={() => set({})}><RotateCcw/>{this.context.resetArgs}</button></>;
    }

    render()
    {
        return <details className="advanced"><summary>{this.context.advanced}<ChevronDown/></summary><fieldset className="block" disabled={this.props.invalid}>{this.input()}{this.mask(this.props.value)}</fieldset><div className="block">{this.editor(this.props)}</div></details>;
    }
}
