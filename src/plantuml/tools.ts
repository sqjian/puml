import * as vscode from 'vscode';
import * as path from 'path';

import { RenderError } from './renders/interfaces';
import { Diagram } from './diagram/diagram';
import { config } from './config';
import { ConfigurationError } from './configReader';
import { outputPanel } from './common';
import { HTTPError } from './renders/httpErrors';

export function isSubPath(from: string, to: string): boolean {
    let rel = path.relative(to, from);
    return !(path.isAbsolute(rel) || rel.substr(0, 2) == "..")
}

export function parseError(error: any): RenderError[] {
    let nb = Buffer.alloc(0);
    if (typeof (error) === "string") {
        return [<RenderError>{ error: error, out: nb }];
    } else if (error instanceof ConfigurationError) {
        return [{ error: error.message, out: nb }];
    } else if (error instanceof Error) {
        let err = error as TypeError;
        return [<RenderError>{ error: err.stack, out: nb }];
    } else if (error instanceof HTTPError) {
        let err = error.originalError as TypeError;
        return [<RenderError>{ error: err.stack, out: nb }];
    } else if (error instanceof Array) {
        let arr = error as any[];
        if (!arr || !arr.length) return [];
        if (instanceOfExportError(arr[0])) return error as RenderError[];
    } else {
        return [error as RenderError];
    }
    return null;
    function instanceOfExportError(object: any): object is RenderError {
        return 'error' in object;
    }
}

export function showMessagePanel(message: any) {
    outputPanel.clear();
    let errs: RenderError[];
    if (typeof (message) === "string") {
        outputPanel.appendLine(message);
    } else if (errs = parseError(message)) {
        for (let e of errs) {
            outputPanel.appendLine(e.error);
        }
    } else {
        outputPanel.appendLine(new Object(message).toString());
    }
    outputPanel.show();
}

export class StopWatch {
    public startTime: Date
    public endTime: Date
    start() {
        this.startTime = new Date();
    }
    stop(): number {
        this.endTime = new Date();
        return this.runTime();
    }
    runTime(): number {
        return this.endTime.getTime() - this.startTime.getTime();
    }
}
export function calculateExportPath(diagram: Diagram, format: string): string {
    // return "" if not saved.
    if (!path.isAbsolute(diagram.dir)) return "";

    let exportDir = "";
    let folder = vscode.workspace.getWorkspaceFolder(diagram.parentUri);
    if (folder && !config.export.includeFolderHierarchy(diagram.parentUri)) {
        exportDir = config.export.outDir(diagram.parentUri).fsPath;
    } else if (folder) {
        let wkdir = folder ? folder.uri.fsPath : "";
        let diagramsRoot = config.diagramsRoot(diagram.parentUri).fsPath;
        let outDir = config.export.outDir(diagram.parentUri).fsPath;
        if (diagramsRoot && isSubPath(diagram.path, diagramsRoot)) {
            // Preserve the path relative to the diagram root under the output directory.
            exportDir = path.join(outDir, path.relative(diagramsRoot, diagram.dir));
        } else if (wkdir && isSubPath(diagram.path, wkdir)) {
            // If current document is in WorkspaceFolder, organize exports in %outDir%/_WorkspaceFolder_.
            exportDir = path.join(outDir, "__WorkspaceFolder__", path.relative(wkdir, diagram.dir));
        }
    } else {
        // export beside the document.
        exportDir = diagram.dir;
    }

    if (config.export.subfolder(diagram.parentUri)) {
        exportDir = path.join(exportDir, diagram.fileName);
    }
    return path.join(exportDir, diagram.name + "." + format);
}
export function addFileIndex(fileName: string, index: number, count: number): string {
    if (count == 1) return fileName;
    let bsName = path.basename(fileName);
    let ext = path.extname(fileName);
    return path.join(
        path.dirname(fileName),
        bsName.substr(0, bsName.length - ext.length) + "-page" + (index + 1) + ext,
    );
}
