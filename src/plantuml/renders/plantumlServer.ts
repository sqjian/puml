import { setMaxListeners } from 'events';
import { webLink } from '../access';
import { localize } from '../common';
import { config, serverFormats } from '../config';
import { Diagram } from '../diagram/diagram';
import { DiagramSource } from '../plantumlURL';
import { addFileIndex } from '../tools';
import { HTTPError } from './httpErrors';
import { httpWrapper } from './httpWrapper';
import { IRender, RenderTask } from './interfaces';
import { Scheduler } from './scheduler';

class PlantumlServer implements IRender {
    private readonly supportsPost = new Map<string, boolean>();
    private readonly requests = new Scheduler();

    limitConcurrency(): boolean {
        return false;
    }

    formats(): string[] {
        return [...serverFormats];
    }

    render(diagram: Diagram, format: string, savePath: string, source = new DiagramSource(diagram)): RenderTask {
        const controller = new AbortController();
        const cancel = () => controller.abort();
        const promise = this.renderPages(source, format, savePath, controller.signal)
            .catch(error => { cancel(); throw error; });
        return { processes: [], cancel, promise };
    }

    private async renderPages(source: DiagramSource, format: string, savePath: string, signal: AbortSignal) {
        const { diagram } = source;
        const server = webLink(config.server.url(diagram.parentUri))?.replace(/\/+$/, '');
        if (!server) throw new Error(localize(53));
        const limit = config.server.concurrency();
        // Every page can be waiting for a slot or in flight on this task's signal.
        if (diagram.pageCount > 8) setMaxListeners(diagram.pageCount + 2, signal);
        return Promise.all(Array.from({ length: diagram.pageCount }, async (_, index) => {
            const file = savePath ? addFileIndex(savePath, index, diagram.pageCount) : '';
            const request = (method: 'GET' | 'POST') =>
                httpWrapper(method, server, source, format, index, file, signal);
            const run = (send: () => Promise<Buffer>) =>
                this.requests.run(server, limit, send, signal, !savePath);
            const page = await run(async () => {
                // An earlier page may have established support while we waited.
                if (this.supportsPost.get(server) === false) return request('GET');
                try {
                    const data = await request('POST');
                    this.supportsPost.set(server, true);
                    return data;
                } catch (error) {
                    if (signal.aborted || this.supportsPost.get(server) ||
                        !(error instanceof HTTPError) || ![404, 405, 501].some(code => error.isHTTPCode(code))) throw error;
                    this.supportsPost.set(server, false);
                    return undefined;
                }
            });
            // Release the POST slot before requeueing, even with concurrency set to one.
            return page ?? run(() => request('GET'));
        }));
    }

    getMapData(diagram: Diagram, savePath: string, source?: DiagramSource): RenderTask {
        return this.render(diagram, 'map', savePath, source);
    }
}

export const plantumlServer = new PlantumlServer();
