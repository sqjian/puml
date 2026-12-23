import * as vscode from 'vscode';
import { ChildProcess } from 'child_process';
import { promises as fs } from 'fs';
import * as path from 'path';

import { IRender, RenderTask, RenderError } from './interfaces';
import { Diagram } from '../diagram/diagram';
import { config } from '../config';
import { localize } from '../common';
import { addFileIndex } from '../tools';
import { runPlantUML } from './processWrapper';

function includePaths(diagram: Diagram): string[] {
    const uri = diagram.parentUri;
    const folder = uri && vscode.workspace.getWorkspaceFolder(uri);
    const paths = new Set<string>();
    if (diagram.dir && path.isAbsolute(diagram.dir)) paths.add(diagram.dir);
    for (const dir of config.includepaths(uri)) {
        if (!dir) continue;
        if (path.isAbsolute(dir)) paths.add(dir);
        else if (folder || diagram.dir) paths.add(path.resolve(folder?.uri.fsPath || diagram.dir, dir));
    }
    const root = config.diagramsRoot(uri);
    if (root) paths.add(root.fsPath);
    return [...paths];
}

class NativeRender implements IRender {
    limitConcurrency(): boolean {
        return true;
    }

    formats(): string[] {
        return [
            'png', 'svg', 'eps', 'pdf', 'vdx', 'xmi', 'scxml', 'html',
            'txt', 'utxt', 'latex', 'latex:nopreamble'
        ];
    }

    render(diagram: Diagram, format: string, savePath: string): RenderTask {
        return this.createTask(diagram, savePath, format);
    }

    getMapData(diagram: Diagram, savePath: string): RenderTask {
        return this.createTask(diagram, savePath);
    }

    private createTask(diagram: Diagram, savePath: string, format?: string): RenderTask {
        const processes: ChildProcess[] = [];
        const controller = new AbortController();
        return {
            processes,
            promise: this.renderPages(diagram, savePath, format, processes, controller.signal),
            cancel() {
                if (controller.signal.aborted) return;
                controller.abort();
                for (const child of processes) {
                    child.kill();
                    const timer = setTimeout(() => child.kill('SIGKILL'), 1000);
                    child.once('close', () => clearTimeout(timer));
                }
            }
        };
    }

    private async renderPages(diagram: Diagram, savePath: string, format: string, processes: ChildProcess[], signal: AbortSignal): Promise<Buffer[]> {
        const paths = includePaths(diagram);
        const args = ['-charset', 'utf-8'];
        if (paths.length) args.unshift('-Dplantuml.include.path=' + paths.join(path.delimiter));
        if (diagram.path) args.push('-filename', path.basename(diagram.path));
        // Native PlantUML cannot write HTML to a pipe. Embed its SVG as a standalone image.
        if (format) args.push('-pipe', '-t' + (format === 'html' ? 'svg' : format));
        else args.push('-pipemap');

        const pages: Buffer[] = [];
        for (let index = 0; index < diagram.pageCount; index++) {
            if (signal.aborted) throw new Error('Cancelled');
            const params = [...args, '-pipeimageindex', String(index)];
            let output: Buffer;
            try {
                output = await runPlantUML(diagram.parentUri, params, diagram.content, processes);
                if (signal.aborted) throw new Error('Cancelled');
                if (format && !output.length) {
                    throw <RenderError>{ error: localize(54, null, format), out: output };
                }
            } catch (err) {
                if (err instanceof Error) throw err;
                throw <RenderError>{ error: localize(10, null, diagram.name, err.error), out: err.out };
            }
            if (format === 'html') {
                output = Buffer.from(`<!doctype html><meta charset="utf-8"><title>PlantUML</title>\n` +
                    `<img alt="PlantUML" src="data:image/svg+xml;base64,${output.toString('base64')}">\n`);
            }
            if (savePath && output.length) {
                const file = addFileIndex(savePath, index, diagram.pageCount);
                await fs.writeFile(file, output);
                output = Buffer.from(file);
            }
            pages.push(output);
        }
        return pages;
    }
}

export const nativeRender = new NativeRender();
