import * as vscode from 'vscode';
import { languageCompletions } from '../plantuml/intellisense/languageCompletion';
import { macroCompletionItems } from '../plantuml/intellisense/macroCompletion';
import { diagramAt } from '../plantuml/diagram';
import { variableCompletionItems } from '../plantuml/intellisense/variableCompletion';

export class Completion implements vscode.CompletionItemProvider {
    public async provideCompletionItems(document: vscode.TextDocument, position: vscode.Position, token: vscode.CancellationToken)
        : Promise<vscode.CompletionItem[]> {
        if (token.isCancellationRequested) return [];
        const language = await languageCompletions(document.uri);
        if (token.isCancellationRequested) return [];
        const diagram = diagramAt(document, position);
        const macros = macroCompletionItems(diagram, position);
        const variables = variableCompletionItems(diagram, position, language.names);
        return [...macros, ...language.items, ...variables];
    }
}
