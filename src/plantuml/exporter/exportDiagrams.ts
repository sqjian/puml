import * as vscode from 'vscode';
import { promises as fs } from 'fs';
import * as path from 'path';
import { requireRenderAccess } from '../access';
import { RenderError } from '../renders/interfaces';
import { Diagram } from '../diagram/diagram';
import { config } from '../config';
import { localize } from '../common';
import { parseError, calculateExportPath } from '../tools';
import { appliedRender } from './appliedRender';
import { exportDiagram } from './exportDiagram';

export async function exportDiagrams(diagrams: Diagram[], format: string, bar: vscode.StatusBarItem): Promise<Buffer[][]> {
    if (!diagrams.length) return [];
    for (const diagram of diagrams) requireRenderAccess(diagram.parentUri);
    const uri = diagrams[0].parentUri;
    const limit = appliedRender(uri).limitConcurrency() ? config.exportConcurrency(uri) : diagrams.length;
    const workers = Math.min(diagrams.length, Math.max(1, Math.floor(limit) || 1));
    const errors: RenderError[] = [];
    const results: Buffer[][] = [];
    let next = 0;
    async function worker() {
        while (next < diagrams.length) {
            const index = next++;
            const diagram = diagrams[index];
            try {
                if (!path.isAbsolute(diagram.dir)) throw new Error(localize(1, null));
                const file = calculateExportPath(diagram, format.split(':')[0]);
                await fs.mkdir(path.dirname(file), { recursive: true });
                results[index] = await exportDiagram(diagram, format, file, bar).promise;
            } catch (error) {
                errors.push(...parseError(error));
            }
        }
    }
    await Promise.all(Array.from({ length: workers }, worker));
    if (errors.length) throw errors;
    return results;
}
