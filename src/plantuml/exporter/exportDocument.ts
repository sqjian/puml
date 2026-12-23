import { canRender } from '../access';
import * as vscode from 'vscode';
import * as path from 'path';

import { appliedRender } from './appliedRender'
import { Diagram } from '../diagram/diagram';
import { currentDiagram, diagramsOf } from '../diagram/tools';
import { config } from '../config';
import { localize, bar } from '../common';
import { showMessagePanel, StopWatch } from '../tools';
import { exportDiagrams } from './exportDiagrams';

export async function exportDocument(all: boolean) {
    let stopWatch = new StopWatch();
    stopWatch.start();
    let editor = vscode.window.activeTextEditor;
    if (!editor) {
        vscode.window.showInformationMessage(localize(0, null));
        return;
    }
    if (!canRender(editor.document.uri) || editor.document.uri.scheme !== 'file' || !path.isAbsolute(editor.document.fileName)) {
        vscode.window.showInformationMessage(localize(1, null));
        return;
    };
    let format = config.exportFormat(editor.document.uri);
    if (!format) {
        format = await vscode.window.showQuickPick(appliedRender(editor.document.uri).formats());
        if (!format) return;
    }
    let diagrams: Diagram[] = [];
    if (all) {
        diagrams = diagramsOf(editor.document);
        if (!diagrams.length) {
            vscode.window.showInformationMessage(localize(2, null));
            return;
        }
    } else {
        let dg = currentDiagram();
        if (!dg) {
            vscode.window.showInformationMessage(localize(3, null));
            return;
        }
        diagrams.push(dg);
        editor.selections = [new vscode.Selection(dg.start, dg.end)];
    }
    try {
        const results = await exportDiagrams(diagrams, format, bar);
        stopWatch.stop();
        if (!results.length) return;
        const viewReport = localize(26, null);
        void vscode.window.showInformationMessage(localize(4, null), viewReport).then(btn => {
            if (btn !== viewReport) return;
            const files = results.flat().filter(file => file.length);
            showMessagePanel([localize(27, null, diagrams.length, files.length, stopWatch.runTime() / 1000),
                ...files].join('\n'));
        });
    } finally {
        bar.hide();
    }
}
