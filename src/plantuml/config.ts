import * as vscode from 'vscode';
import * as path from 'path';
import { localize } from './common';
import { ConfigReader } from './configReader';

export const RenderType = {
    Native: 'Native',
    PlantUMLServer: 'PlantUMLServer'
};

class Config extends ConfigReader {
    constructor() {
        super('plantuml');
    }

    bin(uri: vscode.Uri): string {
        const bin = this.read<string>('bin', uri)?.trim();
        if (!bin) return process.platform === 'win32' ? 'plantuml.exe' : 'plantuml';
        // Leave bare command names to PATH, resolve relative paths against this workspace.
        const folder = uri && vscode.workspace.getWorkspaceFolder(uri);
        return folder && !path.isAbsolute(bin) && /[\\/]/.test(bin)
            ? path.resolve(folder.uri.fsPath, bin) : bin;
    }

    binArgs(uri: vscode.Uri): string[] {
        return this.read<string[]>('binArgs', uri) || [];
    }

    fileExtensions(uri: vscode.Uri): string {
        let extReaded = this.read<string>('fileExtensions', uri).replace(/\s/g, "");
        let exts = extReaded || ".*";
        if (exts.indexOf(",") > 0) exts = `{${exts}}`;
        //REG: .* | .wsd | {.wsd,.java}
        if (!exts.match(/^(.\*|\.\w+|\{\.\w+(,\.\w+)*\})$/)) {
            throw new Error(localize(18, null, extReaded));
        }
        return exts;
    }

    diagramsRoot(uri: vscode.Uri): vscode.Uri {
        let folder = uri ? vscode.workspace.getWorkspaceFolder(uri) : undefined;
        if (!folder) return undefined;
        let fsPath = path.join(
            folder.uri.fsPath,
            this.read<string>("diagramsRoot", uri)
        );
        return vscode.Uri.file(fsPath);
    }

    exportOutDir(uri: vscode.Uri): vscode.Uri {
        let folder = uri ? vscode.workspace.getWorkspaceFolder(uri) : undefined;
        if (!folder) return undefined;
        let fsPath = path.join(
            folder.uri.fsPath,
            this.read<string>("exportOutDir", uri) || "out"
        );
        return vscode.Uri.file(fsPath);
    }

    exportFormat(uri: vscode.Uri): string {
        return this.read<string>('exportFormat', uri);
    }

    exportSubFolder(uri: vscode.Uri): boolean {
        return this.read<boolean>('exportSubFolder', uri);
    }

    exportIncludeFolderHeirarchy(uri: vscode.Uri): boolean {
        return this.read<boolean>('exportIncludeFolderHeirarchy', uri);
    }

     exportConcurrency(uri: vscode.Uri): number {
        return this.read<number>('exportConcurrency') || 3;
    }

    exportMapFile(uri: vscode.Uri): boolean {
        return this.read<boolean>('exportMapFile', uri) || false;
    }

    get previewAutoUpdate(): boolean {
        return this.read<boolean>('previewAutoUpdate');
    }

    get previewSnapIndicators(): boolean {
        return this.read<boolean>('previewSnapIndicators');
    }

    get previewSwapMouseButtons(): boolean {
        return this.read<boolean>('previewSwapMouseButtons');
    }

    server(uri: vscode.Uri): string {
        return this.read<string>('server', uri).trim().replace(/\/+$/g, "");
    }

    get urlFormat(): string {
        return this.read<string>('urlFormat');
    }

    get urlResult(): string {
        return this.read<string>('urlResult') || "MarkDown";
    }

    render(uri: vscode.Uri): string {
        return this.read<string>('render', uri) || RenderType.Native;
    }

    includepaths(uri: vscode.Uri): string[] {
        return this.read<string[]>('includepaths', uri);
    }
    lintDiagramNoName(uri: vscode.Uri): boolean {
        return this.read<boolean>('lintDiagramNoName', uri);
    }
}

export const config = new Config();
