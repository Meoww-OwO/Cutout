import { Component, type DragEvent } from "react";
import { Boundary } from "../../shared/controls/boundary";
import { Upload } from "lucide-react";
import { LocaleContext, type Copy } from "../../shared/language/locale";

type Props = { illustration: string, pick: () => void, select: (file: File) => void };

function shortcut(copy: Copy)
{
    return <div className="shortcut">{copy.paste}<kbd className="control">Ctrl</kbd><kbd className="command">{"\u2318"}</kbd><kbd>V</kbd></div>;
}

export class Dropzone extends Component<Props>
{
    static contextType = LocaleContext;
    declare context: Copy;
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
        return <section aria-label={this.context.mobile} className={"frame drop" + (this.state.active ? " over" : "")} onDragOver={event => this.hover(event)} onDragLeave={() => this.setState({ active: false })} onDrop={event => this.drop(event)} onClick={this.props.pick}><Boundary/><div className="prompt"><div className="art"><img alt="" className="artwork" src={this.props.illustration} width="800" height="533" draggable="false"/></div><h1><span className="desktop" key={String(this.state.active)}>{this.state.active ? this.context.release : this.context.drop}</span><span className="handheld">{this.context.mobile}</span></h1>{shortcut(this.context)}<p className="handheld hint">{this.context.tap}</p><button type="button" className="primary pick"><Upload/>{this.context.pick}</button><span className="formats">{"JPG \u00b7 PNG \u00b7 WebP"}</span></div></section>;
    }
}
