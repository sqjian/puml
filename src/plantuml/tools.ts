import * as vscode from 'vscode';
import * as path from 'path';

import { RenderError } from './renders/interfaces';
import { Diagram } from './diagram/diagram';
import { config } from './config';
import { ConfigurationError } from './configReader';
import { outputPanel } from './common';

export function isSubPath(from: string, to: string): boolean {
    let rel = path.relative(to, from);
    return !(path.isAbsolute(rel) || rel.substr(0, 2) == "..")
}

export function parseError(error: unknown): RenderError[] {
    if (Array.isArray(error)) return error.flatMap(parseError);
    if (error && typeof error === 'object' && 'error' in error && 'out' in error) return [error as RenderError];
    const message = error instanceof ConfigurationError ? error.message :
        error instanceof Error ? error.stack || error.message : String(error);
    return [{ error: message, out: Buffer.alloc(0) }];
}

export function showMessagePanel(message: unknown) {
    outputPanel.clear();
    for (const item of parseError(message)) outputPanel.appendLine(item.error);
    outputPanel.show();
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
