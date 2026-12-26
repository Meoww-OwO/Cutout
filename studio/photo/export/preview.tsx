import { Component, type DragEvent } from "react";
import { ArrowDownToLine, Eye, ImagePlus, MousePointer2, ScanLine, X } from "lucide-react";
import { outputName, PNG } from "../../../core/photo/input/limits";
import { vi } from "../../shared/language/vi";

export type Picture = { source: File, url: string, original: string, width: number, height: number };
type Props = { photo: Picture, pick: () => void, clear: () => void };

export function dragFile(transfer: DataTransfer, photo: Picture)
{
    transfer.effectAllowed = "copy";
    transfer.setData("DownloadURL", PNG + ":" + outputName(photo.source.name) + ":" + photo.url);
    transfer.setData("text/uri-list", photo.url);
}

export class Preview extends Component<Props>
{
    state = { before: false };

    private drag(event: DragEvent)
    {
        dragFile(event.dataTransfer, this.props.photo);
    }

    private compare()
    {
        return <button type="button" className="secondary compare" aria-pressed={this.state.before} onClick={() => this.setState({ before: !this.state.before })}>{this.state.before ? <ScanLine/> : <Eye/>}{this.state.before ? vi.cutout : vi.original}</button>;
    }

    private photo({ original, url }: Picture)
    {
        return <div className="canvas"><img src={this.state.before ? original : url} alt={this.state.before ? vi.original : vi.preview} draggable={!this.state.before} onDragStart={event => this.drag(event)}/>{this.compare()}<button type="button" aria-label={vi.dismiss} className="icon clear" onClick={this.props.clear}><X/></button></div>;
    }

    private actions({ url, source }: Picture)
    {
        return <div className="exports"><button type="button" className="secondary" onClick={this.props.pick}><ImagePlus/>{vi.another}</button><a className="primary" href={url} download={outputName(source.name)} draggable="true" onDragStart={event => this.drag(event)}><ArrowDownToLine/>{vi.download}</a></div>;
    }

    render()
    {
        return <section className="frame result">{this.photo(this.props.photo)}<div className="toolbar"><div className="details"><strong>{this.props.photo.width} {"\u00d7"} {this.props.photo.height} px</strong><span><MousePointer2/>{vi.drag}</span></div>{this.actions(this.props.photo)}</div></section>;
    }
}
