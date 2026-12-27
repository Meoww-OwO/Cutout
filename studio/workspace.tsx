"use client";

import { Component, createRef } from "react";
import { AlertCircle, X } from "lucide-react";
import { ACCEPT, checkPhoto, FORMATS } from "../core/photo/input/limits";
import type { Language, Preset, Theme } from "../core/preferences/preset/schema";
import { disk, empty, restore, save, type Workspace as Local } from "../browser/preferences/storage/vault";
import { milestone, type Outcome, type Progress } from "../browser/photo/task/protocol";
import { Session } from "../browser/photo/task/session";
import { Boundary } from "./shared/controls/boundary";
import { Header } from "./shared/controls/brand";
import { Status } from "./shared/controls/status";
import { LocaleContext, appearance, locale, message, translations, type Appearance, type Locale } from "./shared/language/locale";
import { Dropzone } from "./photo/upload/dropzone";
import { Preview, type Picture } from "./photo/export/preview";
import { Panel } from "./preferences/dialog/panel";

const opposite = { light: "dark", dark: "light" } as const;
type Props = { worker: string, illustration: string };
type State = { language: Locale, theme: Appearance, workspace: Local, open: boolean, saving: boolean, notice: string, progress?: Progress, picture?: Picture };

function revoke(picture?: Picture)
{
    if (picture)
    {
        URL.revokeObjectURL(picture.url);
        URL.revokeObjectURL(picture.original);
    }
}

export default class Workspace extends Component<Props, State>
{
    state: State = { language: "en", theme: "light", workspace: empty, open: false, saving: false, notice: "" };
    private readonly picker = createRef<HTMLInputElement>();
    private readonly paste = (event: ClipboardEvent) => this.clipboard(event);
    private readonly block = (event: DragEvent) => event.preventDefault();
    private job?: Session;
    private scheme!: MediaQueryList;
    private readonly synchronize = () => this.initialize(this.state.workspace);
    private queue: Promise<boolean> = Promise.resolve(true);

    componentDidMount()
    {
        this.scheme = window.matchMedia("(prefers-color-scheme: dark)");
        this.scheme.addEventListener("change", this.synchronize);
        window.addEventListener("languagechange", this.synchronize);
        this.synchronize();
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
        this.scheme.removeEventListener("change", this.synchronize);
        window.removeEventListener("languagechange", this.synchronize);
        document.removeEventListener("paste", this.paste);
        window.removeEventListener("drop", this.block);
        window.removeEventListener("dragover", this.block);
    }

    private initialize(workspace: Local)
    {
        const language = locale(workspace.profile.language, navigator.languages.length ? navigator.languages : [navigator.language]);
        const theme = appearance(workspace.profile.theme, this.scheme.matches);
        document.documentElement.lang = language;
        document.documentElement.dataset.theme = theme;
        document.title = "Cutout | " + translations[language].mobile;
        this.setState({ workspace, language, theme });
    }

    private storageError()
    {
        this.setState({ notice: "storage" });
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

    private personalize(theme: Theme, language: Language)
    {
        this.persist({ ...this.state.workspace, profile: { ...this.state.workspace.profile, theme, language } });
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
        this.setState({ progress: undefined, notice: code });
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
            return <section className="frame waiting"><Boundary/><Status progress={progress} cancel={() => this.cancel()}/></section>;
        }
        if (picture)
        {
            return <Preview key={picture.url} photo={picture} clear={() => this.clear()} pick={() => this.picker.current!.click()}/>;
        }
        return <Dropzone illustration={this.props.illustration} pick={() => this.picker.current!.click()} select={file => this.start(file, this.state.workspace)}/>;
    }

    private settings()
    {
        return <Panel personalize={(theme, language) => this.personalize(theme, language)} saving={this.state.saving} workspace={this.state.workspace} worker={this.props.worker} close={() => this.setState({ open: false })} save={local => this.apply(local)} list={entries => this.saveList(entries)}/>;
    }

    private notice()
    {
        const copy = translations[this.state.language];
        return <div className="alert" role="alert"><AlertCircle/><span>{this.state.notice === "storage" ? copy.storage : message(copy, this.state.notice)}</span><button className="icon" aria-label={copy.dismiss} onClick={() => this.setState({ notice: "" })}><X/></button></div>;
    }

    render()
    {
        const copy = translations[this.state.language];
        return <LocaleContext.Provider value={copy}><div className="workspace"><Header busy={!!this.state.progress} theme={this.state.theme} next={() => this.personalize(opposite[this.state.theme], this.state.workspace.profile.language)} open={() => this.setState({ open: true })}/><main><input ref={this.picker} hidden type="file" accept={ACCEPT} aria-label={copy.pick} onChange={event => this.upload(event.currentTarget)}/>{this.body(this.state)}{this.state.notice ? this.notice() : null}</main>{this.state.open ? this.settings() : null}</div></LocaleContext.Provider>;
    }
}
