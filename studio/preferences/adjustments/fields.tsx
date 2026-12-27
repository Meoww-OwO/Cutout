import { useContext } from "react";
import { LocaleContext } from "../../shared/language/locale";

type Field = { name: string, label: string, value: number, change: (value: number) => void, hint?: string };
const unsignedMax = 0xffffffff;

function number(text: string, change: Field["change"])
{
    if (/^\d*$/.test(text) && Number(text) <= unsignedMax)
    {
        change(Number(text));
    }
}

export function Dimension({ name, label, value, change, hint }: Field)
{
    const copy = useContext(LocaleContext);
    return <label className="field">{label}<input type="text" name={name} inputMode="numeric" placeholder={hint ?? copy.automatic} value={value || ""} onChange={event => number(event.target.value, change)}/></label>;
}

export function Slider({ label, value, change, min = 0 }: Pick<Field, "label" | "value" | "change"> & { min?: number })
{
    return <label className="range"><span>{label}<output>{value}%</output></span><input type="range" min={min} max="100" value={value} onChange={event => change(event.target.valueAsNumber)}/></label>;
}
