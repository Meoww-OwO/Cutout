import { Component, createRef } from "react";
import { Check, RotateCcw, X, SlidersHorizontal, ImageDown, Bookmark } from "lucide-react";
import { defaults, needsModel, type Preset, type Profile, type Settings } from "../../../core/preferences/preset/schema";
import type { Workspace } from "../../../browser/preferences/storage/vault";
import { Session } from "../../../browser/photo/task/session";
import type { Outcome, Progress } from "../../../browser/photo/task/protocol";
import { LocaleContext, message, type Copy } from "../../shared/language/locale";
import { Choices } from "../adjustments/choices";
import { Options, type Personalize } from "../adjustments/options";
import { Presets } from "../sharing/presets";
import { Output } from "../adjustments/output";
import { readArgs } from "../../../core/preferences/preset/arguments";

const tabs = { config: SlidersHorizontal, output: ImageDown, presets: Bookmark };
type Tab = keyof typeof tabs;
type Props = { personalize: Personalize, saving: boolean, workspace: Workspace, worker: string, close: () => void, save: (value: Workspace) => void, list: (entries: Preset[]) => Promise<boolean> };
type State = Workspace & { tab: Tab, geometry: string, invalid: boolean, raw: string, title: string, note: string, progress?: Progress };

export class Panel extends Component<Props, State>
{
    static contextType = LocaleContext;
    declare context: Copy;
    private readonly dialog = createRef<HTMLDialogElement>();
    private job?: Session;
    state: State = { ...this.props.workspace, tab: "config", geometry: "", invalid: false, raw: JSON.stringify(this.props.workspace.profile.current.args, null, 2), title: "", note: "" };

    componentDidMount()
    {
        this.dialog.current!.showModal();
    }

    componentWillUnmount()
    {
        this.dialog.current!.close();
        this.job?.cancel();
    }

    private async dismiss()
    {
        const dialog = this.dialog.current!;
        if (dialog.inert)
        {
            return;
        }
        dialog.inert = true;
        await Promise.allSettled(dialog.getAnimations().map(animation => animation.finished));
        this.props.close();
    }

    private patch(change: Partial<Profile>)
    {
        this.setState(({ profile }) => ({ profile: { ...profile, ...change }, note: "" }));
    }

    private update(change: Partial<Settings>)
    {
        if (change.args)
        {
            this.setState({ raw: JSON.stringify(change.args, null, 2), invalid: false });
        }
        this.patch({ current: { ...this.state.profile.current, ...change } });
    }

    private edit(raw: string)
    {
        const args = readArgs(raw);
        this.setState({ raw, invalid: !args });
        if (args)
        {
            this.patch({ current: { ...this.state.profile.current, args } });
        }
    }

    private choose(preset: Preset)
    {
        this.update(preset.settings);
        this.setState({ title: preset.name });
    }

    private list(entries: Preset[])
    {
        this.patch({ presets: entries });
        return this.props.list(entries);
    }

    private accept(file: File, output: Outcome)
    {
        if (output.kind === "model")
        {
            this.patch({ installed: output.model, current: { ...this.state.profile.current, model: output.model } });
            this.setState({ weights: file, progress: undefined, note: "success", geometry: " \u00b7 " + output.width + " \u00d7 " + output.height });
        }
        else
        {
            this.fail("worker");
        }
    }

    private inspect(file: File)
    {
        try
        {
            this.job = new Session(this.props.worker, { kind: "inspect", weights: file, settings: this.state.profile.current }, { done: output => this.accept(file, output), report: progress => this.setState({ progress }), fail: code => this.fail(code) });
        }
        catch
        {
            this.fail("worker");
        }
    }

    private fail(code: string)
    {
        this.setState({ progress: undefined, note: code });
    }

    private stop()
    {
        this.job?.cancel();
        this.setState({ progress: undefined });
    }

    private remove()
    {
        this.update({ model: null, normalization: defaults.normalization, args: {} });
        this.patch({ installed: null });
        this.setState({ weights: null });
    }

    private notice()
    {
        return this.state.note === "success" ? this.context.success + this.state.geometry : message(this.context, this.state.note);
    }

    private tab(tab: Tab)
    {
        const Icon = tabs[tab];
        return <button key={tab} data-tab={tab} disabled={this.state.invalid || !!this.state.progress} aria-pressed={this.state.tab === tab} onClick={() => this.setState({ tab, note: "" })}><Icon/>{this.context[tab]}</button>;
    }

    private tabs()
    {
        return <Choices tabs value={this.state.tab}>{[this.tab("config"), this.tab("output"), this.tab("presets")]}</Choices>;
    }

    private content({ profile, title, progress, tab, invalid, raw }: State)
    {
        if (tab === "output")
        {
            return <Output value={profile.current.output} change={output => this.update({ output })}/>;
        }
        if (tab === "presets")
        {
            return <Presets settings={profile.current} title={title} rename={name => this.setState({ title: name })} list={profile.presets} save={entries => this.list(entries)} choose={preset => this.choose(preset)}/>;
        }
        return <Options settings={profile.current} installed={profile.installed} raw={raw} invalid={invalid} edit={text => this.edit(text)} language={this.props.workspace.profile.language} theme={this.props.workspace.profile.theme} personalize={this.props.personalize} update={change => this.update(change)} model={file => this.inspect(file)} remove={() => this.remove()} progress={progress} cancel={() => this.stop()}/>;
    }

    private footer({ profile, weights, progress }: State)
    {
        const { theme, language } = this.props.workspace.profile;
        return this.confirm({ profile: { ...profile, language, theme }, weights }, needsModel(profile.current, profile.installed), !!progress || this.state.invalid);
    }

    private confirm({ profile, weights }: Workspace, missing: boolean, busy: boolean)
    {
        return <footer>{missing && <p className="notice">{this.context.restore + " \u00b7 " + profile.current.model!.name}</p>}<div className="row"><button className="text-btn" disabled={!!this.state.progress} onClick={() => this.update(defaults)}><RotateCcw/>{this.context.reset}</button><button className="primary" disabled={missing || busy} onClick={() => this.props.save({ profile, weights })}><Check/>{this.context.next}</button></div></footer>;
    }

    render()
    {
        return <dialog aria-labelledby="settings-title" ref={this.dialog} onCancel={event =>
        {
            event.preventDefault();
            this.dismiss();
        }} onClick={event => event.target === this.dialog.current ? this.dismiss() : undefined}><div className="panel" inert={this.props.saving} aria-busy={this.props.saving}><div className="panel-top"><h2 id="settings-title">{this.context.settings}</h2><button className="icon" aria-label={this.context.dismiss} onClick={() => this.dismiss()}><X/></button></div>{this.tabs()}<div className="scroll" key={this.state.tab}>{this.state.note && <p className="notice" role="status">{this.notice()}</p>}{this.content(this.state)}</div>{this.footer(this.state)}</div></dialog>;
    }
}
