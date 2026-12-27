import { useContext } from "react";
import { flushSync } from "react-dom";
import { Moon, Sun, Settings } from "lucide-react";
import { LocaleContext, type Appearance } from "../language/locale";

const symbols = { dark: Moon, light: Sun };
type Props = { theme: Appearance, next: () => void, open: () => void, busy: boolean };

function switchTheme(button: HTMLButtonElement, change: () => void)
{
    if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    {
        change();
        return;
    }
    const bounds = button.getBoundingClientRect();
    const x = bounds.left + bounds.width / 2;
    const y = bounds.top + bounds.height / 2;
    document.documentElement.style.setProperty("--origin", x + "px " + y + "px");
    const transition = document.startViewTransition(() => flushSync(change));
    transition.ready.catch(() => undefined);
}

function logo()
{
    return <svg width="33" height="33" viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M1 5a4 4 0 0 1 4-4h22a4 4 0 0 1 3.5 2.1L3.1 30.5A4 4 0 0 1 1 27zM31 8v7h-7zM24 15v8h-8zM31 23v4a4 4 0 0 1-4 4h-3v-8zM16 23v8H8z"/></svg>;
}

export function Header({ theme, next, busy, open }: Props)
{
    const copy = useContext(LocaleContext);
    const Icon = symbols[theme];
    const label = copy.theme + " (" + copy[theme] + ")";
    return <header className="topbar"><div className="brand">{logo()}Cutout</div><div className="actions"><button type="button" className="icon" data-theme={theme} title={label} aria-label={label} onClick={event => switchTheme(event.currentTarget, next)}><Icon/></button><span className="divider"/><button className="icon" type="button" disabled={busy} title={copy.settings} aria-label={copy.settings} onClick={open}><Settings/></button></div></header>;
}
