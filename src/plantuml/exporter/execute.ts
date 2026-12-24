import { promises as fs } from 'fs';
import * as path from 'path';
import type { StatusBarItem } from 'vscode';
import { requireRenderAccess } from '../access';
import { localize } from '../common';
import { exportDiagram } from './exportDiagram';
import { ExportInput, ExportJob, ExportResult, failure, planExports } from './plan';

async function render(job: ExportJob, bar?: StatusBarItem): Promise<ExportResult> {
    const { source, diagram, format, file, renderer, mapFile } = job;
    try {
        requireRenderAccess(diagram.parentUri);
        if (bar) {
            bar.text = localize(7, path.basename(file));
            bar.show();
        }
        await fs.mkdir(path.dirname(file), { recursive: true });
        const pages = await exportDiagram(diagram, format, file, renderer, mapFile).promise;
        const files = pages.filter(page => page.length).map(page => page.toString());
        return { source, status: 'success', files, errors: [] };
    } catch (error) {
        return failure(source, error);
    }
}

export async function executeExports(inputs: ExportInput[], bar?: StatusBarItem): Promise<ExportResult[]> {
    const entries = await planExports(inputs);
    const results: ExportResult[] = [];
    const native = new Map<string, number[]>();
    const running: Promise<void>[] = [];
    async function run(index: number) {
        const entry = entries[index];
        results[index] = 'status' in entry ? entry : await render(entry, bar);
    }
    for (const [index, entry] of entries.entries()) {
        if ('status' in entry || !entry.limit) {
            running.push(run(index));
        } else {
            const key = entry.diagram.parentUri.toString();
            if (!native.has(key)) native.set(key, []);
            native.get(key).push(index);
        }
    }
    for (const indices of native.values()) {
        const { limit } = entries[indices[0]] as ExportJob;
        let next = 0;
        async function worker() {
            while (next < indices.length) await run(indices[next++]);
        }
        await Promise.all(Array.from({ length: Math.min(indices.length, limit) }, worker));
    }
    await Promise.all(running);
    return results;
}
