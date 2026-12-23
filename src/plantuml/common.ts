import * as vscode from 'vscode';
import labels = require('../../langs/lang.nls.json');

export const languageid = 'plantuml';
export const extensionId = 'sqjian.puml';
export const outputPanel = vscode.window.createOutputChannel('puml');
export const bar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left);

export function localize(index: number, ...args: (string | number)[]): string {
    return vscode.l10n.t(labels[index], ...args);
}
