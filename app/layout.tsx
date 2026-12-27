import type { ReactNode } from "react";
import "@fontsource-variable/inter/wght.css";
import "./base.css";
import "./editor.css";
import "./panel.css";
import "./motion.css";

export const metadata = { title: "Cutout | Remove background", description: "Remove image backgrounds and export PNG, WebP or JPEG files in your browser." };

export default function Layout({ children }: { children: ReactNode })
{
    return <html lang="en"><body>{children}</body></html>;
}
