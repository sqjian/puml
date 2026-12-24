import { canRender } from '../access';
import * as vscode from 'vscode';
import * as path from 'path';

import { appliedRender } from './appliedRender';
import { selectDiagrams } from '../../commands/selection';
import { config } from '../config';
import { localize } from '../common';
import { runExport } from './report';

export async function exportDocument(all: boolean) {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
        vscode.window.showInformationMessage(localize(0));
        return;
    }
    if (!canRender(editor.document.uri) || editor.document.uri.scheme !== 'file' || !path.isAbsolute(editor.document.fileName)) {
        vscode.window.showInformationMessage(localize(1));
        return;
    }
    let format: string = config.export.format(editor.document.uri);
    if (!format) {
        format = await vscode.window.showQuickPick(appliedRender(editor.document.uri).formats());
        if (!format) return;
    }
    const diagrams = selectDiagrams(editor, all);
    if (!diagrams.length) {
        void vscode.window.showInformationMessage(localize(all ? 2 : 3));
        return;
    }
    await runExport([{ uri: editor.document.uri, format, diagrams }]);
}
