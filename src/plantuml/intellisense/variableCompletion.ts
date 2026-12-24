import * as vscode from 'vscode';
import { Diagram } from '../diagram/diagram';

export function variableCompletionItems(diagram: Diagram, position: vscode.Position, languageWords: Set<string>): vscode.CompletionItem[] {
    if (!diagram) return [];
    const variables = new Set<string>();
    const excludeLine = position.line - diagram.start.line;
    for (const [index, line] of diagram.lines.entries()) {
        if (index === excludeLine || /^\s*[!@]/.test(line)) continue;
        for (const word of line.match(/\w+/g) ?? []) {
            if (!languageWords.has(word)) variables.add(word);
        }
    }
    return Array.from(variables, variable => {
        const item = new vscode.CompletionItem(variable, vscode.CompletionItemKind.Variable);
        item.insertText = new vscode.SnippetString(variable);
        return item;
    });
}
