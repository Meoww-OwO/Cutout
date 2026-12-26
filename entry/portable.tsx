import { createRoot } from "react-dom/client";
import Workspace from "../studio/workspace";

const illustration = document.getElementById("art")!.textContent!;
const worker = URL.createObjectURL(new Blob([document.getElementById("worker")!.textContent!], { type: "text/javascript" }));

createRoot(document.getElementById("root")!).render(<Workspace illustration={illustration} worker={worker}/>);
