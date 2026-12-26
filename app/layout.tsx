import type { ReactNode } from "react";
import "@fontsource-variable/inter/wght.css";
import "./base.css";
import "./editor.css";
import "./panel.css";

export const metadata = { title: "Cutout | T\u00e1ch n\u1ec1n \u1ea3nh", description: "T\u00e1ch n\u1ec1n \u1ea3nh ngay tr\u00ean thi\u1ebft b\u1ecb, l\u01b0u PNG trong su\u1ed1t." };

export default function Layout({ children }: { children: ReactNode })
{
    return <html lang="vi"><body>{children}</body></html>;
}
