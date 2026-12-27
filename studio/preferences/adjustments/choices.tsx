import type { ReactElement } from "react";
import { Highlight, HighlightItem } from "@animate-ui/react/primitives/effects/highlight";

const spring = { type: "spring", stiffness: 520, damping: 39, mass: 0.8, opacity: { duration: 0 } } as const;
const border = { top: -1, left: -1 };
type Props = { value: string, children: ReactElement[], tabs?: boolean };

export function Choices({ value, children, tabs }: Props)
{
    return <Highlight as={tabs ? "nav" : "div"} containerClassName={tabs ? "tabs" : "segments"} mode="parent" boundsOffset={tabs ? undefined : border} controlledItems click={false} value={value} exitDelay={0} transition={spring} className="selection">{children.map(child => <HighlightItem asChild key={child.key} value={String(child.key)}>{child}</HighlightItem>)}</Highlight>;
}
