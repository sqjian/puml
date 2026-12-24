import * as vscode from 'vscode';
import { macrosOf } from './macros';
import { Diagram } from '../diagram/diagram';

export function macroCompletionItems(diagram: Diagram, position: vscode.Position): vscode.CompletionItem[] {
    if (!diagram) return [];
    return macrosOf(diagram, position).map(macro => {
        const item = new vscode.CompletionItem(macro.name, vscode.CompletionItemKind.Method);
        item.detail = macro.getDetailLabel();
        item.insertText = new vscode.SnippetString(macro.name);
        return item;
    });
}
