import { readFileSync } from "node:fs";
import { createCoverageMap } from "@vitest/istanbul-lib-coverage";

const report = createCoverageMap(JSON.parse(readFileSync("coverage/coverage-final.json", "utf8")));
const decisions = report.files().map(file => report.fileCoverageFor(file).computeMcdcTotals());
const count = decisions.reduce((total, value) => total + value.total, 0);
const covered = decisions.reduce((total, value) => total + value.covered, 0);

if (!count || covered !== count)
{
    throw new Error("MC/DC conditions covered " + covered + "/" + count);
}

process.stdout.write("Istanbul MC/DC conditions " + covered + "/" + count + "\n");
