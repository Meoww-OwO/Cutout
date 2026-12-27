import { Component } from "react";
import { Camera, Check, Download, FileDown, FileUp, ImageUp, QrCode, Save, Trash2, X } from "lucide-react";
import { createPreset, decodePreset, MAX_NAME, saveAs, type Preset, type Settings } from "../../../core/preferences/preset/schema";
import { fromJson, jsonLink, qrImage } from "../../../browser/preferences/sharing/codec";
import { fromPhoto } from "../../../browser/preferences/sharing/camera";
import { ACCEPT } from "../../../core/photo/input/limits";
import { LocaleContext, type Copy } from "../../shared/language/locale";
import { Scanner } from "./scanner";

type Props = { settings: Settings, list: Preset[], title: string, rename: (name: string) => void, save: (list: Preset[]) => Promise<boolean>, choose: (preset: Preset) => void };
const json = ".json,application/json";

export class Presets extends Component<Props>
{
    static contextType = LocaleContext;
    declare context: Copy;
    state = { note: "", qr: "", camera: false, invalid: false };

    private export()
    {
        return this.named(this.props.title.trim());
    }

    private named(title: string)
    {
        return createPreset(title ? title : this.context.unnamed, this.props.settings);
    }

    private async store()
    {
        try
        {
            this.notice(await this.props.save(saveAs(this.props.list, createPreset(this.props.title, this.props.settings))) ? this.context.saved : this.context.storage);
        }
        catch
        {
            this.notice(this.context.invalidName, true);
        }
    }

    private notice(note: string, invalid = false)
    {
        this.setState({ note, invalid, camera: false, qr: "" });
    }

    private apply(preset: Preset)
    {
        this.props.choose(preset);
        this.notice(this.context.imported);
    }

    private decode(text?: string)
    {
        try
        {
            this.apply(decodePreset(text ?? ""));
        }
        catch
        {
            this.notice(this.context.invalid, true);
        }
    }

    private async read(input: HTMLInputElement, file?: File)
    {
        input.value = "";
        if (!file)
        {
            return;
        }
        try
        {
            if (input.accept === json)
            {
                return this.apply(await fromJson(file));
            }
            this.decode(await fromPhoto(file));
        }
        catch
        {
            this.notice(this.context.invalid, true);
        }
    }

    private async share()
    {
        if (this.state.qr)
        {
            return this.notice("");
        }
        this.setState({ qr: await qrImage(this.export()), camera: false, note: "" });
    }

    private file(accept: string, label: string, Icon: typeof FileUp)
    {
        return <label className="secondary input-button"><Icon/>{label}<input type="file" aria-label={label} accept={accept} onChange={event => this.read(event.target, event.target.files?.[0])}/></label>;
    }

    private async remove(preset: Preset)
    {
        this.notice(await this.props.save(this.props.list.filter(saved => saved.name !== preset.name)) ? "" : this.context.storage);
    }

    private row(preset: Preset)
    {
        return <li key={preset.name}><button className="select-preset" onClick={() => this.apply(preset)}><span>{preset.name}</span><small>{this.context[preset.settings.quality]}</small></button><button className="icon" aria-label={this.context.delete + " " + preset.name} onClick={() => this.remove(preset)}><Trash2/></button></li>;
    }

    private saveForm()
    {
        return this.nameInput(this.props.list.some(entry => entry.name === this.props.title.trim()));
    }

    private nameInput(exists: boolean)
    {
        return <div className="save-wrap"><label htmlFor="preset-title">{this.context.name}</label><div className="row"><input type="text" id="preset-title" maxLength={MAX_NAME} value={this.props.title} placeholder={this.context.placeholder} onChange={event => this.rename(event.target.value.replace(/[\x00-\x1f\x7f]/g, ""))}/><button className="primary" onClick={() => this.store()}><Save/>{exists ? this.context.replace : this.context.save}</button></div></div>;
    }

    private rename(title: string)
    {
        this.props.rename(title);
        this.notice("");
    }

    private exports()
    {
        return <div className="block"><h3>{this.context.copy}</h3><div className="row equal"><a className="secondary" download="cutout.json" href={jsonLink(this.export())}><FileDown/>{this.context.json}</a><button className="secondary" onClick={() => this.share().catch(() => this.notice(this.context.qrError, true))}>{this.state.qr ? <X/> : <QrCode/>}{this.state.qr ? this.context.closeQr : this.context.qr}</button></div>{this.state.qr && <div className="qr"><img src={this.state.qr} alt={this.context.qrAlt}/><a className="text-btn" download="cutout-qr.png" href={this.state.qr}><Download/>{this.context.qrDownload}</a></div>}<small>{this.context.shareNote}</small></div>;
    }

    private imports()
    {
        return <div className="block"><h3>{this.context.import}</h3><div className="row equal wrap">{this.file(json, this.context.upload, FileUp)}{this.file(ACCEPT, this.context.qrFile, ImageUp)}<button className="secondary" onClick={() => this.setState({ camera: true, qr: "", note: "" })}><Camera/>{this.context.scan}</button></div>{this.state.camera && <Scanner receive={text => this.decode(text)} close={() => this.notice("")} fail={() => this.notice(this.context.camera, true)}/>}</div>;
    }

    render()
    {
        return <div className="controls">{this.saveForm()}{this.state.note && <p role="status" className="notice">{!this.state.invalid && <Check/>}{this.state.note}</p>}{this.props.list.length > 0 && <ul className="saved">{this.props.list.map(preset => this.row(preset))}</ul>}{this.exports()}{this.imports()}</div>;
    }
}
