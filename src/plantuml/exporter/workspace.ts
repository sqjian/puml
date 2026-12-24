import * as vscode from 'vscode';
import { canRender } from '../access';
import { localize } from '../common';
import { config } from '../config';
import { appliedRender } from './appliedRender';
import { ExportInput } from './plan';
import { runExport } from './report';

async function discover(uri: vscode.Uri): Promise<vscode.Uri[]> {
    const stat = await vscode.workspace.fs.stat(uri);
    if (!(stat.type & vscode.FileType.Directory)) return [uri];
    const extensions = config.export.fileExtensions(uri);
    if (!extensions.length) return [];
    const suffix = extensions.length === 1 ? extensions[0] : '{' + extensions.join(',') + '}';
    return vscode.workspace.findFiles(new vscode.RelativePattern(uri, '**/*' + suffix), null);
}

export async function exportWorkspace(target?: vscode.Uri, selection?: vscode.Uri[]) {
    const folders = vscode.workspace.workspaceFolders;
    if (!folders?.length) return;
    const selected = selection?.length ? selection : target ? [target] : undefined;
    const roots = selected ?? folders.map(folder => folder.uri);
    const seen = new Set<string>();
    const files: ExportInput[] = [];
    for (const root of roots) {
        if (!(root instanceof vscode.Uri) || root.scheme !== 'file' || !canRender(root)) continue;
        try {
            for (const uri of await discover(selected ? root : config.diagramsRoot(root))) {
                if (seen.has(uri.toString())) continue;
                seen.add(uri.toString());
                try {
                    files.push({ uri, format: config.export.format(uri) });
                } catch (error) {
                    files.push({ uri, error, format: '' });
                }
            }
        } catch (error) {
            files.push({ uri: root, error, format: '' });
        }
    }
    if (!files.length) {
        void vscode.window.showInformationMessage(localize(8));
        return;
    }
    const missing = files.filter(file => !file.error && !file.format);
    if (missing.length) {
        const format = await vscode.window.showQuickPick(appliedRender(missing[0].uri).formats(), {
            placeHolder: localize(34),
        });
        if (!format) return;
        for (const file of missing) file.format = format;
    }
    await runExport(files);
}
