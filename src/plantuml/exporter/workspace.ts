import * as vscode from 'vscode';
import { canRender } from '../access';
import { appliedRender } from './appliedRender';
import { config } from '../config';
import { localize, bar } from '../common';
import { showMessagePanel, StopWatch } from '../tools';
import { exportFiles } from './exportURIs';
import { FileAndFormat } from './exportURI';

export async function exportWorkspace(target?: vscode.Uri, selection?: vscode.Uri[]) {
    const folders = vscode.workspace.workspaceFolders;
    if (!folders?.length) return;
    const roots = selection?.length ? selection : target ? [target] :
        folders.filter(folder => canRender(folder.uri)).map(folder => config.diagramsRoot(folder.uri));
    const unique = new Map<string, vscode.Uri>();
    for (const uri of roots) {
        if (!(uri instanceof vscode.Uri) || !canRender(uri) || uri.scheme !== 'file') continue;
        const stat = await vscode.workspace.fs.stat(uri);
        if (stat.type & vscode.FileType.Directory) {
            const extensions = config.export.fileExtensions(uri);
            if (!extensions.length) continue;
            const suffix = extensions.length === 1 ? extensions[0] : '{' + extensions.join(',') + '}';
            const pattern = new vscode.RelativePattern(uri, '**/*' + suffix);
            for (const file of await vscode.workspace.findFiles(pattern, null)) unique.set(file.toString(), file);
        } else {
            unique.set(uri.toString(), uri);
        }
    }
    const files: FileAndFormat[] = [...unique.values()].map(uri => ({ uri, format: config.export.format(uri) }));
    if (!files.length) {
        void vscode.window.showInformationMessage(localize(8));
        return;
    }
    const missing = files.find(file => !file.format);
    if (missing) {
        const format = await vscode.window.showQuickPick(appliedRender(missing.uri).formats(), {
            placeHolder: localize(34),
        });
        if (!format) return;
        for (const file of files) file.format ||= format;
    }

    const stopWatch = new StopWatch();
    stopWatch.start();
    try {
        const { results, errors } = await exportFiles(files, bar);
        stopWatch.stop();
        const viewReport = localize(26);
        const message = results.length ? localize(errors.length ? 12 : 13, results.length) : localize(29);
        if (!results.length && !errors.length) {
            void vscode.window.showInformationMessage(message);
            return;
        }
        void vscode.window.showInformationMessage(message, viewReport).then(btn => {
            if (btn !== viewReport) return;
            const diagrams = results.flat();
            const paths = diagrams.flat().filter(file => file.length);
            const report = localize(28, results.length, diagrams.length, paths.length, stopWatch.runTime() / 1000);
            showMessagePanel([report, ...paths, ...errors.map(e => e.error)].join('\n'));
        });
    } finally {
        bar.hide();
    }
}
