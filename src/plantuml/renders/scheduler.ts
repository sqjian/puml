interface Queue {
    active: number;
    limit: number;
    waiting: Set<() => void>;
}

/** Separate extension-host budgets by workspace folder or server address. */
export class Scheduler {
    private readonly queues = new Map<string, Queue>();

    run<T>(key: string, limit: number, work: () => Promise<T>): Promise<T> {
        let queue = this.queues.get(key);
        if (!queue) {
            queue = { active: 0, limit, waiting: new Set() };
            this.queues.set(key, queue);
        }
        queue.limit = limit;
        return new Promise<T>((resolve, reject) => {
            queue.waiting.add(async () => {
                try {
                    resolve(await work());
                } catch (error) {
                    reject(error);
                } finally {
                    queue.active--;
                    this.drain(key, queue);
                }
            });
            this.drain(key, queue);
        });
    }

    private drain(key: string, queue: Queue) {
        while (queue.active < queue.limit && queue.waiting.size) {
            const start = queue.waiting.values().next().value;
            queue.waiting.delete(start);
            queue.active++;
            start();
        }
        if (!queue.active) this.queues.delete(key);
    }
}
