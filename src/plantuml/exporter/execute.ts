import { promises as fs } from 'fs';
import * as path from 'path';
import { StatusBarItem, workspace } from 'vscode';
import { Scheduler } from '../renders/scheduler';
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

const nativeExports = new Scheduler();

export async function executeExports(inputs: ExportInput[], bar?: StatusBarItem): Promise<ExportResult[]> {
    const entries = await planExports(inputs);
    return Promise.all(entries.map(entry => {
        if ('status' in entry) return entry;
        if (!entry.limit) return render(entry, bar);
        const folder = workspace.getWorkspaceFolder(entry.diagram.parentUri);
        return nativeExports.run(folder?.uri.toString() ?? '', entry.limit, () => render(entry, bar));
    }));
}
