import { Component, createRef } from "react";
import { Check, RotateCcw, X, SlidersHorizontal, Bookmark } from "lucide-react";
import { defaults, needsModel, type Preset, type Profile, type Settings } from "../../../core/preferences/preset/schema";
import type { Workspace } from "../../../browser/preferences/storage/vault";
import { Session } from "../../../browser/photo/task/session";
import type { Outcome, Progress } from "../../../browser/photo/task/protocol";
import { vi, message } from "../../shared/language/vi";
import { Options } from "../adjustments/options";
import { Presets } from "../sharing/presets";

type Props = { saving: boolean, workspace: Workspace, worker: string, close: () => void, save: (value: Workspace) => void, list: (entries: Preset[]) => Promise<boolean> };
type State = Workspace & { presets: boolean, title: string, note: string, progress?: Progress };

export class Panel extends Component<Props, State>
{
    private readonly dialog = createRef<HTMLDialogElement>();
    private job?: Session;
    state: State = { ...this.props.workspace, presets: false, title: "", note: "" };

    componentDidMount()
    {
        this.dialog.current!.showModal();
    }

    componentWillUnmount()
    {
        this.job?.cancel();
    }

    private patch(change: Partial<Profile>)
    {
        this.setState(({ profile }) => ({ profile: { ...profile, ...change }, note: "" }));
    }

    private update(change: Partial<Settings>)
    {
        this.patch({ current: { ...this.state.profile.current, ...change } });
    }

    private choose(preset: Preset)
    {
        this.patch({ current: preset.settings });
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
            this.setState({ weights: file, progress: undefined, note: vi.success + " \u00b7 " + output.width + " \u00d7 " + output.height });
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
        this.setState({ progress: undefined, note: message(code) });
    }

    private stop()
    {
        this.job?.cancel();
        this.setState({ progress: undefined });
    }

    private remove()
    {
        this.patch({ installed: null, current: { ...this.state.profile.current, model: null, normalization: defaults.normalization } });
        this.setState({ weights: null });
    }

    private tabs()
    {
        return <nav className="tabs"><button aria-pressed={!this.state.presets} onClick={() => this.setState({ presets: false })}><SlidersHorizontal/>{vi.config}</button><button disabled={!!this.state.progress} aria-pressed={this.state.presets} onClick={() => this.setState({ presets: true })}><Bookmark/>{vi.presets}</button></nav>;
    }

    private content({ profile, title, progress }: State)
    {
        if (this.state.presets)
        {
            return <Presets settings={profile.current} title={title} rename={name => this.setState({ title: name })} list={profile.presets} save={entries => this.list(entries)} choose={preset => this.choose(preset)}/>;
        }
        return <Options settings={profile.current} installed={profile.installed} theme={profile.theme} setTheme={theme => this.patch({ theme })} update={change => this.update(change)} model={file => this.inspect(file)} remove={() => this.remove()} progress={progress} cancel={() => this.stop()}/>;
    }

    private footer({ profile, weights, progress }: State)
    {
        return this.confirm({ profile, weights }, needsModel(profile.current, profile.installed), !!progress);
    }

    private confirm({ profile, weights }: Workspace, missing: boolean, busy: boolean)
    {
        return <footer>{missing && <p className="notice">{vi.restore + " \u00b7 " + profile.current.model!.name}</p>}<div className="row"><button className="text-btn" onClick={() => this.patch({ current: defaults })}><RotateCcw/>{vi.reset}</button><button className="primary" disabled={missing || busy} onClick={() => this.props.save({ profile, weights })}><Check/>{vi.next}</button></div></footer>;
    }

    render()
    {
        return <dialog aria-labelledby="settings-title" ref={this.dialog} onCancel={this.props.close} onClick={event => event.target === this.dialog.current ? this.props.close() : undefined}><div className="panel" inert={this.props.saving} aria-busy={this.props.saving}><div className="panel-top"><h2 id="settings-title">{vi.settings}</h2><button className="icon" aria-label={vi.dismiss} onClick={this.props.close}><X/></button></div>{this.tabs()}<div className="scroll" key={String(this.state.presets)}>{this.state.note && <p className="notice" role="status">{this.state.note}</p>}{this.content(this.state)}</div>{this.footer(this.state)}</div></dialog>;
    }
}
