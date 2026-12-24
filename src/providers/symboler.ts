import * as vscode from 'vscode';
import { diagramsOf } from '../plantuml/diagram';
import { languageId } from '../plantuml/common';

const embeddedLanguages = [
    'markdown', 'c', 'csharp', 'cpp', 'clojure', 'coffeescript', 'fsharp', 'go', 'groovy',
    'java', 'javascript', 'javascriptreact', 'lua', 'objective-c', 'objective-cpp', 'php',
    'perl', 'perl6', 'python', 'ruby', 'rust', 'swift', 'typescript', 'typescriptreact', 'vb', 'plaintext',
];

export const symbolSelector: vscode.DocumentSelector = [
    { scheme: '*', language: languageId },
    ...['file', 'untitled'].flatMap(scheme => embeddedLanguages.map(language => ({ scheme, language }))),
];

export class SymbolProvider implements vscode.DocumentSymbolProvider {
    provideDocumentSymbols(document: vscode.TextDocument, token: vscode.CancellationToken): vscode.SymbolInformation[] {
        if (token.isCancellationRequested) return [];
        return diagramsOf(document).map(diagram => {
            const location = new vscode.Location(document.uri, new vscode.Range(diagram.start, diagram.end));
            return new vscode.SymbolInformation(diagram.name, vscode.SymbolKind.Object, '', location);
        });
    }
}
