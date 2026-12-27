import { Component } from "react";
import { formats, type ExportOptions } from "../../../core/preferences/preset/output";
import { LocaleContext, type Copy } from "../../shared/language/locale";
import { Choices } from "./choices";
import { Dimension, Slider } from "./fields";

type Props = { value: ExportOptions, change: (output: ExportOptions) => void };
const names = { png: "PNG", jpeg: "JPEG", webp: "WebP" };

export class Output extends Component<Props>
{
    static contextType = LocaleContext;
    declare context: Copy;

    private update(change: Partial<ExportOptions>)
    {
        this.props.change({ ...this.props.value, ...change });
    }

    private text(name: "filename" | "author" | "title" | "copyright")
    {
        return <label className="field">{this.context[name]}<input type="text" name={name} value={this.props.value[name]} onChange={event => this.update({ [name]: event.target.value })}/></label>;
    }

    private file({ format, quality }: ExportOptions)
    {
        return <div className="block"><h3>{this.context.fileType}</h3><Choices value={format}>{formats.map(type => <button key={type} data-format={type} aria-pressed={type === format} onClick={() => this.update({ format: type })}>{names[type]}</button>)}</Choices>{format !== "png" && <Slider label={this.context.quality} min={1} value={quality} change={quality => this.update({ quality })}/>}{this.text("filename")}<small>{this.context.nameTip}</small></div>;
    }

    private size({ width, height }: ExportOptions)
    {
        return <div className="block"><h3>{this.context.dimensions}</h3><div className="pair"><Dimension label={this.context.width} name="width" value={width} change={width => this.update({ width })}/><Dimension label={this.context.height} name="height" value={height} change={height => this.update({ height })}/></div><small>{this.context.sizeTip}</small></div>;
    }

    private background({ format, transparent, color }: ExportOptions)
    {
        const solid = format === "jpeg";
        return <div className="block">{solid ? <small>{this.context.solid}</small> : <label className="row toggle"><input type="checkbox" name="transparent" checked={transparent} onChange={event => this.update({ transparent: event.target.checked })}/>{this.context.transparent}</label>}{(solid || !transparent) && <label className="row color">{this.context.background}<span>{color.toUpperCase()}</span><input type="color" value={color} name="color" onChange={event => this.update({ color: event.target.value })}/></label>}</div>;
    }

    private metadata()
    {
        return <div className="block"><h3>{this.context.metadata}</h3><small>{this.context.fieldsTip}</small>{this.text("title")}{this.text("author")}{this.text("copyright")}</div>;
    }

    render()
    {
        const { value } = this.props;
        return <div className="controls">{this.file(value)}{this.size(value)}{this.background(value)}{value.format === "png" ? this.metadata() : null}</div>;
    }
}
