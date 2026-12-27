import { createContext } from "react";
import type { Language, Theme } from "../../../core/preferences/preset/schema";
import { en } from "./en";
import { es } from "./es";
import { ja } from "./ja";
import { vi } from "./vi";

export type Copy = typeof en;
export type Locale = Exclude<Language, "auto">;
export type Appearance = Exclude<Theme, "system">;
export const languages: Record<Locale, string> = { en: "English", vi: "Ti\u1ebfng Vi\u1ec7t", es: "Espa\u00f1ol", ja: "\u65e5\u672c\u8a9e" };
export const translations: Record<Locale, Copy> = { en, vi, es, ja };
export const LocaleContext = createContext<Copy>(en);

export function locale(language: Language, preferences: readonly string[]): Locale
{
    if (language !== "auto")
    {
        return language;
    }
    for (const preference of preferences)
    {
        const code = preference.toLowerCase().split(/[-_]/)[0];
        if (Object.hasOwn(languages, code))
        {
            return code as Locale;
        }
    }
    return "en";
}

export function appearance(theme: Theme, dark: boolean): Appearance
{
    return theme === "system" ? dark ? "dark" : "light" : theme;
}

export function message(copy: Copy, code: string)
{
    return Object.hasOwn(copy.errors, code) ? copy.errors[code as keyof Copy["errors"]] : copy.error;
}
