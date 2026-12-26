import Workspace from "../studio/workspace";
import { site } from "../dist/site";

export default function Page()
{
    return <Workspace {...site}/>;
}
