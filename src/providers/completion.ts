import * as vscode from 'vscode';
import { languageCompletions } from '../plantuml/intellisense/languageCompletion';
import { macroCompletionItems } from '../plantuml/intellisense/macroCompletion';
import { diagramAt } from '../plantuml/diagram/tools';
import { variableCompletionItems } from '../plantuml/intellisense/variableCompletion';
import { languageId } from '../plantuml/common';

export class Completion extends vscode.Disposable implements vscode.CompletionItemProvider {
    private _disposables: vscode.Disposable[] = [];

    constructor() {
        super(() => this.dispose());
        let sel: vscode.DocumentSelector = [
            { scheme: '*', language: languageId },
        ];
        this._disposables.push(
            vscode.languages.registerCompletionItemProvider(sel, this)
        );
    }

    dispose() {
        this._disposables && this._disposables.length && this._disposables.map(d => d.dispose());
    }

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
