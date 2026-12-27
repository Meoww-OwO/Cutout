import { Component, createRef } from "react";
import { X } from "lucide-react";
import { fromVideo } from "../../../browser/preferences/sharing/camera";
import { LocaleContext, type Copy } from "../../shared/language/locale";

type Props = { receive: (text: string) => void, close: () => void, fail: () => void };
const delay = 250;

function stop(stream: MediaStream)
{
    stream.getTracks().forEach(track => track.stop());
}

export class Scanner extends Component<Props>
{
    static contextType = LocaleContext;
    declare context: Copy;
    private readonly video = createRef<HTMLVideoElement>();
    private stream?: MediaStream;
    private timer?: ReturnType<typeof setTimeout>;
    private active = false;

    componentDidMount()
    {
        this.active = true;
        this.start().catch(() => this.props.fail());
    }

    componentWillUnmount()
    {
        this.active = false;
        clearTimeout(this.timer);
        if (this.stream)
        {
            stop(this.stream);
        }
    }

    private async start()
    {
        this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (!this.active)
        {
            return stop(this.stream);
        }
        this.video.current!.srcObject = this.stream;
        await this.video.current!.play();
        this.tick();
    }

    private tick()
    {
        if (this.active)
        {
            this.timer = setTimeout(() => this.read().catch(() => this.props.fail()), delay);
        }
    }

    private async read()
    {
        this.received(await fromVideo(this.video.current!));
    }

    private received(text?: string)
    {
        if (text && this.active)
        {
            return this.props.receive(text);
        }
        this.tick();
    }

    render()
    {
        return <div className="camera"><video ref={this.video} muted playsInline/><p>{this.context.position}</p><button className="secondary" onClick={this.props.close}><X/>{this.context.stop}</button></div>;
    }
}
