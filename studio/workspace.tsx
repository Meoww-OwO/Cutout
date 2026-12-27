"use client";

import { Component, createRef } from "react";
import { AlertCircle, LockKeyhole, X } from "lucide-react";
import { ACCEPT, checkPhoto, FORMATS } from "../core/photo/input/limits";
import type { Preset, Theme } from "../core/preferences/preset/schema";
import { disk, empty, restore, save, type Workspace as Local } from "../browser/preferences/storage/vault";
import { milestone, type Outcome, type Progress } from "../browser/photo/task/protocol";
import { Session } from "../browser/photo/task/session";
import { Header } from "./shared/controls/brand";
import { Status } from "./shared/controls/status";
import { message, vi } from "./shared/language/vi";
import { Dropzone } from "./photo/upload/dropzone";
import { Preview, type Picture } from "./photo/export/preview";
import { Panel } from "./preferences/dialog/panel";

type Props = { worker: string, illustration: string };
type State = { workspace: Local, open: boolean, saving: boolean, notice: string, progress?: Progress, picture?: Picture };

function revoke(picture?: Picture)
{
    if (picture)
    {
        URL.revokeObjectURL(picture.url);
        URL.revokeObjectURL(picture.original);
    }
}

function privacy()
{
    return <div className="caption"><span><LockKeyhole/>{vi.privacy}</span><span>{vi.formats}<i/>{vi.limit}</span></div>;
}

export default class Workspace extends Component<Props, State>
{
    state: State = { workspace: empty, open: false, saving: false, notice: "" };
    private readonly picker = createRef<HTMLInputElement>();
    private readonly paste = (event: ClipboardEvent) => this.clipboard(event);
    private readonly block = (event: DragEvent) => event.preventDefault();
    private job?: Session;
    private queue: Promise<boolean> = Promise.resolve(true);

    componentDidMount()
    {
        document.documentElement.dataset.keyboard = /Mac|iPhone|iPad/.test(navigator.platform) ? "command" : "control";
        document.addEventListener("paste", this.paste);
        window.addEventListener("drop", this.block);
        window.addEventListener("dragover", this.block);
        restore(disk).then(local => this.initialize(local)).catch(() => this.storageError());
    }

    componentWillUnmount()
    {
        this.job?.cancel();
        revoke(this.state.picture);
        document.removeEventListener("paste", this.paste);
        window.removeEventListener("drop", this.block);
        window.removeEventListener("dragover", this.block);
    }

    private initialize(workspace: Local)
    {
        document.documentElement.dataset.theme = workspace.profile.theme;
        this.setState({ workspace });
    }

    private storageError()
    {
        this.setState({ notice: vi.storage });
    }

    private persist(workspace: Local)
    {
        this.initialize(workspace);
        this.queue = this.queue.then(() => save(disk, workspace)).then(() => true).catch(() => this.failedWrite());
        return this.queue;
    }

    private failedWrite()
    {
        this.storageError();
        return false;
    }

    private theme(theme: Theme)
    {
        this.persist({ ...this.state.workspace, profile: { ...this.state.workspace.profile, theme } });
    }

    private saveList(presets: Preset[])
    {
        return this.persist({ ...this.state.workspace, profile: { ...this.state.workspace.profile, presets } });
    }

    private apply(workspace: Local)
    {
        this.confirm(workspace, JSON.stringify(workspace.profile.current) !== JSON.stringify(this.state.workspace.profile.current));
    }

    private async confirm(workspace: Local, changed: boolean)
    {
        this.setState({ saving: true, notice: "" });
        await this.persist(workspace);
        this.setState({ open: false, saving: false });
        if (changed && this.state.picture)
        {
            this.start(this.state.picture.source, workspace);
        }
    }

    private clipboard(event: ClipboardEvent)
    {
        if (this.state.open || this.state.progress)
        {
            return;
        }
        this.pasteImage(event, Array.from(event.clipboardData?.files ?? []).find(candidate => FORMATS.includes(candidate.type)));
    }

    private pasteImage(event: ClipboardEvent, file?: File)
    {
        if (file)
        {
            event.preventDefault();
            this.start(file, this.state.workspace);
        }
    }

    private upload(input: HTMLInputElement)
    {
        if (input.files?.length)
        {
            this.start(input.files[0], this.state.workspace);
        }
        input.value = "";
    }

    private cancel()
    {
        this.job?.cancel();
        this.setState({ progress: undefined });
    }

    private fail(code: string)
    {
        this.setState({ progress: undefined, notice: message(code) });
    }

    private finish(source: File, output: Outcome)
    {
        if (output.kind === "image")
        {
            revoke(this.state.picture);
            this.setState({ progress: undefined, picture: { source, name: output.name, type: output.blob.type, size: output.blob.size, original: URL.createObjectURL(source), url: URL.createObjectURL(output.blob), width: output.width, height: output.height } });
        }
        else
        {
            this.fail("worker");
        }
    }

    private start(file: File, { profile, weights }: Local)
    {
        try
        {
            checkPhoto(file);
            this.setState({ progress: milestone("prepare"), notice: "" });
            this.job = new Session(this.props.worker, { kind: "photo", file, weights, settings: profile.current }, { done: output => this.finish(file, output), report: progress => this.setState({ progress }), fail: code => this.fail(code) });
        }
        catch (error)
        {
            this.fail(error instanceof Error ? error.message : "worker");
        }
    }

    private clear()
    {
        revoke(this.state.picture);
        this.setState({ picture: undefined, notice: "" });
    }

    private body({ picture, progress }: State)
    {
        if (progress)
        {
            return <section className="frame waiting"><Status progress={progress} cancel={() => this.cancel()}/></section>;
        }
        if (picture)
        {
            return <Preview key={picture.url} photo={picture} clear={() => this.clear()} pick={() => this.picker.current!.click()}/>;
        }
        return <Dropzone illustration={this.props.illustration} pick={() => this.picker.current!.click()} select={file => this.start(file, this.state.workspace)}/>;
    }

    private settings()
    {
        return <Panel saving={this.state.saving} workspace={this.state.workspace} worker={this.props.worker} close={() => this.setState({ open: false })} save={local => this.apply(local)} list={entries => this.saveList(entries)}/>;
    }

    private notice()
    {
        return <div className="alert" role="alert"><AlertCircle/><span>{this.state.notice}</span><button className="icon" aria-label={vi.dismiss} onClick={() => this.setState({ notice: "" })}><X/></button></div>;
    }

    render()
    {
        return <div className="workspace"><Header busy={!!this.state.progress} theme={this.state.workspace.profile.theme} next={theme => this.theme(theme)} open={() => this.setState({ open: true })}/><main><input ref={this.picker} hidden type="file" accept={ACCEPT} aria-label={vi.pick} onChange={event => this.upload(event.currentTarget)}/>{this.body(this.state)}{privacy()}{this.state.notice ? this.notice() : null}</main>{this.state.open ? this.settings() : null}</div>;
    }
}
