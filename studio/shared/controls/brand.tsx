import { useContext } from "react";
import { Moon, Sun, Settings } from "lucide-react";
import { LocaleContext, type Appearance } from "../language/locale";

const symbols = { dark: Moon, light: Sun };
const opposite = { light: "dark", dark: "light" } as const;
type Props = { theme: Appearance, next: (theme: Appearance) => void, open: () => void, busy: boolean };

function logo()
{
    return <svg width="33" height="33" viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M1 5a4 4 0 0 1 4-4h22a4 4 0 0 1 3.5 2.1L3.1 30.5A4 4 0 0 1 1 27zM31 8v7h-7zM24 15v8h-8zM31 23v4a4 4 0 0 1-4 4h-3v-8zM16 23v8H8z"/></svg>;
}

export function Header({ theme, next, busy, open }: Props)
{
    const copy = useContext(LocaleContext);
    const Icon = symbols[theme];
    const label = copy.theme + " (" + copy[theme] + ")";
    return <header className="topbar"><div className="brand">{logo()}Cutout</div><div className="actions"><button type="button" className="icon" data-theme={theme} title={label} aria-label={label} onClick={() => next(opposite[theme])}><Icon/></button><span className="divider"/><button className="icon" type="button" disabled={busy} title={copy.settings} aria-label={copy.settings} onClick={open}><Settings/></button></div></header>;
}
