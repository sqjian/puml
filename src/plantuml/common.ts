import * as vscode from 'vscode';
import labels = require('../../langs/lang.nls.json');

export const extensionName = 'puml';
export const extensionId = 'sqjian.' + extensionName;
export const languageId = 'plantuml';
export const commandIds = {
    preview: 'puml.preview',
    exportCurrent: 'puml.exportCurrent',
    exportDocument: 'puml.exportDocument',
    exportWorkspace: 'puml.exportWorkspace',
    urlCurrent: 'puml.urlCurrent',
    urlDocument: 'puml.urlDocument',
    extractSource: 'puml.extractSource',
} as const;
export const previewViewType = commandIds.preview;
export const outputPanel = vscode.window.createOutputChannel(extensionName);
export const bar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left);

export function localize(index: number, ...args: (string | number)[]): string {
    return vscode.l10n.t(labels[index], ...args);
}
