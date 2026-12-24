import * as path from 'path';
import * as vscode from 'vscode';
import { requireRenderAccess } from '../access';
import { localize } from '../common';
import { config } from '../config';
import { diagramsOf } from '../diagram';
import { Diagram } from '../diagram/diagram';
import { nativeRender } from '../renders/native';
import { IRender } from '../renders/interfaces';
import { addFileIndex, calculateExportPath, parseError } from '../tools';
import { appliedRender } from './appliedRender';

export interface ExportInput {
    uri: vscode.Uri;
    format: string;
    diagrams?: Diagram[];
    error?: unknown;
}

export interface ExportResult {
    status: 'success' | 'skipped' | 'failed';
    source: string;
    files: string[];
    errors: string[];
}

export interface ExportJob {
    source: string;
    diagram: Diagram;
    renderer: IRender;
    limit: number;
    format: string;
    file: string;
    mapFile?: string;
}

export function failure(source: string, error: unknown): ExportResult {
    return { source, status: 'failed', files: [], errors: parseError(error).map(e => e.error) };
}

function pathKey(file: string): string {
    const absolute = path.resolve(file);
    if (process.platform === 'win32') return absolute.toLowerCase();
    if (process.platform === 'darwin') return absolute.normalize('NFC').toLowerCase();
    return absolute;
}

// Reserve actual pages and sidecars across the entire batch before creating directories.
export async function planExports(inputs: ExportInput[]): Promise<(ExportJob | ExportResult)[]> {
    const entries: (ExportJob | ExportResult)[] = [];
    const inputsByPath = new Set(inputs.map(input => pathKey(input.uri.fsPath)));
    const owners = new Map<string, ExportJob>();
    const conflicts = new Map<ExportJob, string[]>();

    function mark(job: ExportJob, file: string) {
        if (!conflicts.has(job)) conflicts.set(job, []);
        conflicts.get(job).push(localize(69, file));
    }

    function reserve(job: ExportJob, target: string) {
        const count = job.diagram.pageCount;
        for (let i = 0; i < count; i++) {
            const file = addFileIndex(target, i, count);
            const key = pathKey(file);
            const first = owners.get(key);
            if (first) {
                mark(first, file);
                mark(job, file);
            } else {
                owners.set(key, job);
                if (inputsByPath.has(key)) mark(job, file);
            }
        }
    }

    for (const { uri, format, diagrams, error } of inputs) {
        try {
            if (error) throw error;
            requireRenderAccess(uri);
            const items = diagrams ?? diagramsOf(await vscode.workspace.openTextDocument(uri));
            for (const diagram of items) {
                const source = uri.fsPath + ':' + ((diagram.start?.line ?? 0) + 1) + ' (' + diagram.name + ')';
                try {
                    const renderer = appliedRender(uri);
                    const limit = renderer === nativeRender ? config.native.concurrency(uri) : undefined;
                    const file = calculateExportPath(diagram, format.split(':')[0]);
                    if (!file) throw new Error(localize(1));
                    const mapFile = config.export.mapFile(uri) ? file.slice(0, -path.extname(file).length) + '.cmapx' : undefined;
                    const job = { source, diagram, renderer, limit, format, file, mapFile };
                    entries.push(job);
                    reserve(job, file);
                    if (mapFile) reserve(job, mapFile);
                } catch (error) {
                    entries.push(failure(source, error));
                }
            }
        } catch (error) {
            entries.push(failure(uri.fsPath, error));
        }
    }

    return entries.map(entry => {
        if ('status' in entry || !conflicts.has(entry)) return entry;
        const errors = [...new Set(conflicts.get(entry))];
        return { status: 'skipped', source: entry.source, files: [], errors };
    });
}
