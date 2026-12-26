import { Component, type DragEvent } from "react";
import { Upload } from "lucide-react";
import { vi } from "../../shared/language/vi";

type Props = { illustration: string, pick: () => void, select: (file: File) => void };

function shortcut()
{
    return <div className="shortcut">{vi.paste}<kbd className="control">Ctrl</kbd><kbd className="command">{"\u2318"}</kbd><kbd>V</kbd></div>;
}

export class Dropzone extends Component<Props>
{
    state = { active: false };

    private drop(event: DragEvent)
    {
        event.preventDefault();
        this.setState({ active: false });
        if (event.dataTransfer.files.length)
        {
            this.props.select(event.dataTransfer.files[0]);
        }
    }

    private hover(event: DragEvent)
    {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        this.setState({ active: true });
    }

    render()
    {
        return <section aria-label={vi.mobile} className={"frame drop" + (this.state.active ? " over" : "")} onDragOver={event => this.hover(event)} onDragLeave={() => this.setState({ active: false })} onDrop={event => this.drop(event)} onClick={this.props.pick}><div className="prompt"><img alt="" className="artwork" src={this.props.illustration} width="800" height="533" draggable="false"/><h1><span className="desktop">{this.state.active ? vi.release : vi.drop}</span><span className="handheld">{vi.mobile}</span></h1>{shortcut()}<p className="handheld hint">{vi.tap}</p><button type="button" className="primary pick"><Upload/>{vi.pick}</button></div></section>;
    }
}
