import { get, set } from "idb-keyval";
import { initial, profileSchema, type Profile } from "../../../core/preferences/preset/schema";
import { checksum } from "../../shared/integrity/sha";

const key = "cutout.profile.1";
export type Workspace = { profile: Profile, weights: File | null };
type Envelope = { text: string, sum: string, weights: File | null };
type Disk = { read: () => Promise<Envelope | undefined>, write: (record: Envelope) => Promise<void> };
export const empty: Workspace = { profile: initial, weights: null };

function read()
{
    return get<Envelope>(key);
}

function write(record: Envelope)
{
    return set(key, record);
}

export const disk: Disk = { read, write };

async function validate(record: Envelope | undefined): Promise<Workspace>
{
    if (record === undefined)
    {
        return empty;
    }
    if (record.sum !== await checksum(record.text))
    {
        throw new Error("integrity");
    }
    return { profile: profileSchema.parse(JSON.parse(record.text)), weights: record.weights };
}

export async function restore(storage: Disk)
{
    return validate(await storage.read());
}

async function persist(storage: Disk, text: string, weights: File | null)
{
    await storage.write({ text, weights, sum: await checksum(text) });
}

export function save(storage: Disk, workspace: Workspace)
{
    return persist(storage, JSON.stringify(profileSchema.parse(workspace.profile)), workspace.weights);
}
