interface Queue {
    active: number;
    limit: number;
    previews: Set<() => void>;
    exports: Set<() => void>;
}

/** Each key has its own budget. Preview requests go first without interrupting running work. */
export class Scheduler {
    private readonly queues = new Map<string, Queue>();

    run<T>(key: string, limit: number, work: () => Promise<T>, signal?: AbortSignal, preview = false): Promise<T> {
        if (signal?.aborted) return Promise.reject(new Error('Cancelled'));
        let queue = this.queues.get(key);
        if (!queue) {
            queue = { active: 0, limit, exports: new Set(), previews: new Set() };
            this.queues.set(key, queue);
        }
        queue.limit = limit;
        const waiting = preview ? queue.previews : queue.exports;
        return new Promise<T>((resolve, reject) => {
            const cancel = () => {
                waiting.delete(start);
                reject(new Error('Cancelled'));
            };
            const start = async () => {
                signal?.removeEventListener('abort', cancel);
                try {
                    resolve(await work());
                } catch (error) {
                    reject(error);
                } finally {
                    queue.active--;
                    this.drain(key, queue);
                }
            };
            waiting.add(start);
            signal?.addEventListener('abort', cancel, { once: true });
            this.drain(key, queue);
        });
    }

    private drain(key: string, queue: Queue) {
        while (queue.active < queue.limit) {
            const waiting = queue.previews.size ? queue.previews : queue.exports;
            if (!waiting.size) break;
            const start = waiting.values().next().value;
            waiting.delete(start);
            queue.active++;
            start();
        }
        if (!queue.active) this.queues.delete(key);
    }
}
