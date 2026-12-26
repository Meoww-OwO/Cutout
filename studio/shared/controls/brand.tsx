import { Moon, Sun, Monitor, Settings } from "lucide-react";
import type { Theme } from "../../../core/preferences/preset/schema";
import { vi } from "../language/vi";

const symbols = { system: Monitor, dark: Moon, light: Sun };
const cycle: Record<Theme, Theme> = { light: "dark", dark: "system", system: "light" };

type Props = { theme: Theme, next: (theme: Theme) => void, open: () => void, busy: boolean };

function logo()
{
    return <svg width="33" height="33" viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M1 5a4 4 0 0 1 4-4h22a4 4 0 0 1 3.5 2.1L3.1 30.5A4 4 0 0 1 1 27zM31 8v7h-7zM24 15v8h-8zM31 23v4a4 4 0 0 1-4 4h-3v-8zM16 23v8H8z"/></svg>;
}

function themeButton(props: Props, Icon: typeof Settings)
{
    return switchButton(props, Icon, vi.theme + " (" + vi[props.theme] + ")");
}

function switchButton(props: Props, Icon: typeof Sun, label: string)
{
    return <button type="button" className="icon" title={label} aria-label={label} onClick={() => props.next(cycle[props.theme])}><Icon/></button>;
}

export function Header(props: Props)
{
    return <header className="topbar"><div className="brand">{logo()}Cutout</div><div className="actions">{themeButton(props, symbols[props.theme])}<span className="divider"/><button className="icon" type="button" disabled={props.busy} title={vi.settings} aria-label={vi.settings} onClick={props.open}><Settings/></button></div></header>;
}
