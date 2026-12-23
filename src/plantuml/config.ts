import * as vscode from 'vscode';
import * as path from 'path';
import { localize } from './common';
import { ConfigReader, ConfigurationError } from './configReader';

export const nativeFormats = [
    'png', 'svg', 'eps', 'pdf', 'vdx', 'xmi', 'scxml', 'html',
    'txt', 'utxt', 'latex', 'latex:nopreamble',
] as const;
export const serverFormats = ['png', 'svg', 'txt', 'pdf'] as const;

class Config extends ConfigReader {
    render(uri: vscode.Uri) {
        return this.choice('render', ['native', 'server'], uri);
    }

    server(uri: vscode.Uri): string {
        const url = this.read<string>('server', uri);
        return typeof url === 'string' ? url.trim().replace(/\/+$/, '') : '';
    }

    diagramsRoot(uri: vscode.Uri): vscode.Uri {
        const folder = uri && vscode.workspace.getWorkspaceFolder(uri);
        if (folder) return vscode.Uri.joinPath(folder.uri, this.text('diagramsRoot', uri));
    }

    includePaths(uri: vscode.Uri): string[] {
        return this.strings('includePaths', uri);
    }

    readonly native = {
        executable: (uri: vscode.Uri): string => {
            const bin = this.text('native.executable', uri).trim();
            if (!bin) return process.platform === 'win32' ? 'plantuml.exe' : 'plantuml';
            // Leave bare command names on PATH. Resolve relative paths in the requesting folder.
            const folder = uri && vscode.workspace.getWorkspaceFolder(uri);
            return folder && !path.isAbsolute(bin) && /[\\/]/.test(bin)
                ? path.resolve(folder.uri.fsPath, bin) : bin;
        },
        args: (uri: vscode.Uri) => this.strings('native.args', uri),
    };

    readonly export = {
        format: (uri: vscode.Uri) => this.choice('export.format', ['', ...nativeFormats], uri),
        outDir: (uri: vscode.Uri): vscode.Uri => {
            const folder = uri && vscode.workspace.getWorkspaceFolder(uri);
            if (folder) return vscode.Uri.joinPath(folder.uri, this.text('export.outDir', uri) || 'out');
        },
        fileExtensions: (uri: vscode.Uri): string[] => {
            const value = this.read<unknown>('export.fileExtensions', uri);
            if (Array.isArray(value) && (
                (value.length === 1 && value[0] === '.*') ||
                value.every(ext => typeof ext === 'string' && /^\.\w+$/.test(ext))
            )) return value;
            throw new ConfigurationError(localize(18));
        },
        subfolder: (uri: vscode.Uri) => this.read<boolean>('export.subfolder', uri),
        includeFolderHierarchy: (uri: vscode.Uri) => this.read<boolean>('export.includeFolderHierarchy', uri),
        concurrency: (uri: vscode.Uri): number => {
            const count = this.read<number>('export.concurrency', uri);
            if (!Number.isInteger(count) || count < 1) throw new ConfigurationError(localize(66));
            return count;
        },
        mapFile: (uri: vscode.Uri) => this.read<boolean>('export.mapFile', uri),
    };

    readonly preview = {
        autoUpdate: () => this.read<boolean>('preview.autoUpdate'),
        snapIndicators: () => this.read<boolean>('preview.snapIndicators'),
        swapMouseButtons: () => this.read<boolean>('preview.swapMouseButtons'),
    };

    readonly url = {
        format: () => this.choice('url.format', ['', ...serverFormats]),
        result: () => this.choice('url.result', ['markdown', 'plain']),
    };

    readonly diagnostics = {
        warnOnUnnamedDiagram: (uri: vscode.Uri) => this.read<boolean>('diagnostics.warnOnUnnamedDiagram', uri),
    };
}

export const config = new Config();
