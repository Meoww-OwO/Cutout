import { Component, type DragEvent } from "react";
import { ArrowDownToLine, Eye, ImagePlus, MousePointer2, ScanLine, X } from "lucide-react";
import { LocaleContext, type Copy } from "../../shared/language/locale";

export type Picture = { source: File, name: string, type: string, size: number, url: string, original: string, width: number, height: number };
type Props = { photo: Picture, pick: () => void, clear: () => void };

const kilobyte = 1024;
const megabyte = kilobyte * kilobyte;

function sizeLabel(size: number)
{
    return size >= megabyte ? (size / megabyte).toFixed(2) + " MB" : Math.ceil(size / kilobyte) + " KB";
}

export function dragFile(transfer: DataTransfer, photo: Picture)
{
    transfer.effectAllowed = "copy";
    transfer.setData("DownloadURL", photo.type + ":" + photo.name + ":" + photo.url);
    transfer.setData("text/uri-list", photo.url);
}

export class Preview extends Component<Props>
{
    static contextType = LocaleContext;
    declare context: Copy;
    state = { before: false, ready: false };

    private drag(event: DragEvent)
    {
        dragFile(event.dataTransfer, this.props.photo);
    }

    private compare()
    {
        return <button type="button" className="secondary compare" aria-pressed={this.state.before} onClick={() => this.setState({ before: !this.state.before })}>{this.state.before ? <ScanLine/> : <Eye/>}{this.state.before ? this.context.cutout : this.context.original}</button>;
    }

    private photo({ original, url }: Picture)
    {
        return <div className="canvas" data-before={this.state.before} data-ready={this.state.ready}><img onLoad={() => this.setState({ ready: true })} src={url} alt={this.state.before ? this.context.original : this.context.preview} draggable={!this.state.before} onDragStart={event => this.drag(event)}/><div aria-hidden="true" className="original"><div style={{ backgroundImage: "url(" + original + ")" }}/></div><div aria-hidden="true" className="seam"/>{this.compare()}<button type="button" aria-label={this.context.dismiss} className="icon clear" onClick={this.props.clear}><X/></button></div>;
    }

    private actions({ url, name, type }: Picture)
    {
        return <div className="exports"><button type="button" className="secondary" onClick={this.props.pick}><ImagePlus/>{this.context.another}</button><a className="primary" href={url} download={name} draggable="true" onDragStart={event => this.drag(event)}><ArrowDownToLine/>{this.context.download} {type.slice(6).toUpperCase()}</a></div>;
    }

    render()
    {
        return <section className="frame result">{this.photo(this.props.photo)}<div className="toolbar"><div className="details"><strong>{this.props.photo.width} {"\u00d7"} {this.props.photo.height} px {"\u00b7"} {sizeLabel(this.props.photo.size)}</strong><span><MousePointer2/>{this.context.drag}</span></div>{this.actions(this.props.photo)}</div></section>;
    }
}
