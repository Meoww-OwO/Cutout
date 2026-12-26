import { Component } from "react";
import { Camera, Check, Download, FileDown, FileUp, ImageUp, QrCode, Save, Trash2, X } from "lucide-react";
import { createPreset, decodePreset, MAX_NAME, saveAs, type Preset, type Settings } from "../../../core/preferences/preset/schema";
import { fromJson, jsonLink, qrImage } from "../../../browser/preferences/sharing/codec";
import { fromPhoto } from "../../../browser/preferences/sharing/camera";
import { ACCEPT } from "../../../core/photo/input/limits";
import { vi } from "../../shared/language/vi";
import { Scanner } from "./scanner";

type Props = { settings: Settings, list: Preset[], title: string, rename: (name: string) => void, save: (list: Preset[]) => Promise<boolean>, choose: (preset: Preset) => void };
const json = ".json,application/json";

export class Presets extends Component<Props>
{
    state = { note: "", qr: "", camera: false, invalid: false };

    private export()
    {
        return this.named(this.props.title.trim());
    }

    private named(title: string)
    {
        return createPreset(title ? title : vi.unnamed, this.props.settings);
    }

    private async store()
    {
        try
        {
            this.notice(await this.props.save(saveAs(this.props.list, createPreset(this.props.title, this.props.settings))) ? vi.saved : vi.storage);
        }
        catch
        {
            this.notice(vi.invalidName, true);
        }
    }

    private notice(note: string, invalid = false)
    {
        this.setState({ note, invalid, camera: false, qr: "" });
    }

    private apply(preset: Preset)
    {
        this.props.choose(preset);
        this.notice(vi.imported);
    }

    private decode(text?: string)
    {
        try
        {
            this.apply(decodePreset(text ?? ""));
        }
        catch
        {
            this.notice(vi.invalid, true);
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
            this.notice(vi.invalid, true);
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
        this.notice(await this.props.save(this.props.list.filter(saved => saved.name !== preset.name)) ? "" : vi.storage);
    }

    private row(preset: Preset)
    {
        return <li key={preset.name}><button className="select-preset" onClick={() => this.apply(preset)}><span>{preset.name}</span><small>{vi[preset.settings.quality]}</small></button><button className="icon" aria-label={vi.delete + " " + preset.name} onClick={() => this.remove(preset)}><Trash2/></button></li>;
    }

    private saveForm()
    {
        return this.nameInput(this.props.list.some(entry => entry.name === this.props.title.trim()));
    }

    private nameInput(exists: boolean)
    {
        return <div className="save-wrap"><label htmlFor="preset-title">{vi.name}</label><div className="row"><input type="text" id="preset-title" maxLength={MAX_NAME} value={this.props.title} placeholder={vi.placeholder} onChange={event => this.rename(event.target.value.replace(/[\x00-\x1f\x7f]/g, ""))}/><button className="primary" onClick={() => this.store()}><Save/>{exists ? vi.replace : vi.save}</button></div></div>;
    }

    private rename(title: string)
    {
        this.props.rename(title);
        this.notice("");
    }

    private exports()
    {
        return <div className="block"><h3>{vi.copy}</h3><div className="row equal"><a className="secondary" download="cutout.json" href={jsonLink(this.export())}><FileDown/>{vi.json}</a><button className="secondary" onClick={() => this.share().catch(() => this.notice(vi.invalid, true))}>{this.state.qr ? <X/> : <QrCode/>}{this.state.qr ? vi.closeQr : vi.qr}</button></div>{this.state.qr && <div className="qr"><img src={this.state.qr} alt={vi.qrAlt}/><a className="text-btn" download="cutout-qr.png" href={this.state.qr}><Download/>{vi.qrDownload}</a></div>}<small>{vi.shareNote}</small></div>;
    }

    private imports()
    {
        return <div className="block"><h3>{vi.import}</h3><div className="row equal wrap">{this.file(json, vi.upload, FileUp)}{this.file(ACCEPT, vi.qrFile, ImageUp)}<button className="secondary" onClick={() => this.setState({ camera: true, qr: "", note: "" })}><Camera/>{vi.scan}</button></div>{this.state.camera && <Scanner receive={text => this.decode(text)} close={() => this.notice("")} fail={() => this.notice(vi.camera, true)}/>}</div>;
    }

    render()
    {
        return <div className="controls">{this.saveForm()}{this.state.note && <p role="status" className="notice">{!this.state.invalid && <Check/>}{this.state.note}</p>}{this.props.list.length > 0 && <ul className="saved">{this.props.list.map(preset => this.row(preset))}</ul>}{this.exports()}{this.imports()}</div>;
    }
}
