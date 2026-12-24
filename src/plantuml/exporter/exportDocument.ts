import { canRender } from '../access';
import * as vscode from 'vscode';
import * as path from 'path';

import { appliedRender } from './appliedRender'
import { Diagram } from '../diagram/diagram';
import { currentDiagram, diagramsOf } from '../diagram';
import { config } from '../config';
import { localize } from '../common';
import { runExport } from './report';

export async function exportDocument(all: boolean) {
    let editor = vscode.window.activeTextEditor;
    if (!editor) {
        vscode.window.showInformationMessage(localize(0));
        return;
    }
    if (!canRender(editor.document.uri) || editor.document.uri.scheme !== 'file' || !path.isAbsolute(editor.document.fileName)) {
        vscode.window.showInformationMessage(localize(1));
        return;
    };
    let format: string = config.export.format(editor.document.uri);
    if (!format) {
        format = await vscode.window.showQuickPick(appliedRender(editor.document.uri).formats());
        if (!format) return;
    }
    let diagrams: Diagram[] = [];
    if (all) {
        diagrams = diagramsOf(editor.document);
        if (!diagrams.length) {
            vscode.window.showInformationMessage(localize(2));
            return;
        }
    } else {
        let dg = currentDiagram();
        if (!dg) {
            vscode.window.showInformationMessage(localize(3));
            return;
        }
        diagrams.push(dg);
        editor.selections = [new vscode.Selection(dg.start, dg.end)];
    }
    await runExport([{ uri: editor.document.uri, format, diagrams }]);
}
