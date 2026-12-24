import { IRender, RenderTask } from './interfaces';
import { Diagram } from '../diagram/diagram';
import { DiagramSource } from '../plantumlURL';
import { config, serverFormats } from '../config';
import { localize } from '../common';
import { addFileIndex } from '../tools';
import { httpWrapper } from './httpWrapper';
import { HTTPError } from './httpErrors';

class PlantumlServer implements IRender {
    private readonly supportsPost = new Map<string, boolean>();

    limitConcurrency(): boolean {
        return false;
    }

    formats(): string[] {
        return [...serverFormats];
    }

    render(diagram: Diagram, format: string, savePath: string, source = new DiagramSource(diagram)): RenderTask {
        const server = config.server.url(diagram.parentUri);
        const controller = new AbortController();
        const cancel = () => controller.abort();
        const pages = Array.from({ length: diagram.pageCount }, async (_, index) => {
            if (!server) throw new Error(localize(53));
            const file = savePath ? addFileIndex(savePath, index, diagram.pageCount) : '';
            const request = (method: 'GET' | 'POST') =>
                httpWrapper(method, server, source, format, index, file, controller.signal);
            if (this.supportsPost.get(server) === false) return request('GET');
            try {
                const data = await request('POST');
                this.supportsPost.set(server, true);
                return data;
            } catch (error) {
                // Retry only unsupported POST requests, never cancellations or transient failures.
                if (controller.signal.aborted || this.supportsPost.get(server) ||
                    !(error instanceof HTTPError) || ![404, 405, 501].some(code => error.isHTTPCode(code))) throw error;
                this.supportsPost.set(server, false);
                return request('GET');
            }
        });
        return {
            processes: [], cancel,
            promise: Promise.all(pages).catch(error => { cancel(); throw error; }),
        };
    }

    getMapData(diagram: Diagram, savePath: string, source?: DiagramSource): RenderTask {
        return this.render(diagram, 'map', savePath, source);
    }
}

export const plantumlServer = new PlantumlServer();
