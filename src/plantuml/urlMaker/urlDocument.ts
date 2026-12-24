import { canRender, webLink } from '../access';
import * as vscode from 'vscode';

import { selectDiagrams } from '../../commands/selection';
import { config } from '../config';
import { outputPanel, localize, bar } from '../common';
import { plantumlServer } from '../renders/plantumlServer';
import { makeDiagramsUrl } from './urlMaker';

export async function makeDocumentUrl(all: boolean) {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
        vscode.window.showWarningMessage(localize(14));
        return;
    }

    if (!canRender(editor.document.uri)) return;
    if (!webLink(config.server.url(editor.document.uri))) {
        void vscode.window.showWarningMessage(localize(53));
        return;
    }
    const resultType = config.url.result();
    let format: string = config.url.format();
    if (!format) {
        format = await vscode.window.showQuickPick(plantumlServer.formats());
        if (!format) return;
    }
    const diagrams = selectDiagrams(editor, all);
    if (!diagrams.length) {
        void vscode.window.showWarningMessage(localize(all ? 15 : 3));
        return;
    }
    let results: ReturnType<typeof makeDiagramsUrl>;
    try {
        results = makeDiagramsUrl(diagrams, format, bar);
    } finally {
        bar.hide();
    }

    const links = results.flatMap(({ name, urls }) => urls.map(url =>
        resultType === 'markdown' ? `![${name}](${url} "${name}")` : url));
    outputPanel.replace(links.join(resultType === 'markdown' ? '\n\n' : '\n') + '\n');
    outputPanel.show();
}
