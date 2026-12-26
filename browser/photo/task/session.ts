import { milestone, type Event, type Job, type Outcome, type Report } from "./protocol";

const deadline = 180000;
export type Listener = { report: Report, done: (output: Outcome) => void, fail: (code: string) => void };

export class Session
{
    private readonly worker: Worker;
    private readonly timeout: ReturnType<typeof setTimeout>;
    private readonly listener: Listener;

    constructor(url: string, job: Job, listener: Listener)
    {
        this.listener = listener;
        this.worker = new Worker(url);
        this.timeout = setTimeout(() => this.reject("timeout"), deadline);
        this.worker.onmessage = (event: MessageEvent<Event>) => this.receive(event.data);
        this.worker.onerror = () => this.reject("worker");
        this.worker.onmessageerror = () => this.reject("worker");
        this.worker.postMessage(job);
    }

    cancel()
    {
        clearTimeout(this.timeout);
        this.worker.terminate();
    }

    private reject(code: string)
    {
        this.cancel();
        this.listener.fail(code);
    }

    private receive(event: Event)
    {
        if (event.kind === "progress")
        {
            return this.listener.report(event.value);
        }
        if (event.kind === "failure")
        {
            return this.reject(event.error);
        }
        this.cancel();
        this.listener.report(milestone("complete"));
        this.listener.done(event);
    }
}
