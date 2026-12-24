import * as vscode from 'vscode';
import { diagramsOf } from '../plantuml/diagram';
import { extensionName, languageId, localize } from '../plantuml/common';
import { config } from '../plantuml/config';

export class Diagnoser implements vscode.Disposable {
    private readonly collection = vscode.languages.createDiagnosticCollection(extensionName);
    private readonly subscriptions: vscode.Disposable[];

    constructor() {
        this.subscriptions = [
            this.collection,
            vscode.workspace.onDidOpenTextDocument(doc => this.diagnose(doc)),
            vscode.workspace.onDidChangeTextDocument(e => { if (e.contentChanges.length) this.diagnose(e.document); }),
            vscode.workspace.onDidCloseTextDocument(doc => this.collection.delete(doc.uri)),
            vscode.workspace.onDidChangeConfiguration(event => {
                for (const doc of vscode.workspace.textDocuments) {
                    if (doc.languageId === languageId && event.affectsConfiguration(extensionName + '.diagnostics', doc.uri)) {
                        this.diagnose(doc);
                    }
                }
            }),
        ];
        vscode.workspace.textDocuments.forEach(doc => this.diagnose(doc));
    }

    dispose() {
        this.subscriptions.forEach(subscription => subscription.dispose());
    }

    private diagnose(document: vscode.TextDocument) {
        if (document.languageId !== languageId) return;
        this.collection.set(document.uri, diagnosticsOf(document));
    }
}

export function diagnosticsOf(document: vscode.TextDocument): vscode.Diagnostic[] {
    const diagnostics: vscode.Diagnostic[] = [];
    const names = new Set<string>();
    const warnOnUnnamed = config.diagnostics.warnOnUnnamedDiagram(document.uri);
    for (const diagram of diagramsOf(document)) {
        const range = document.lineAt(diagram.start.line).range;
        if (warnOnUnnamed && !diagram.nameRaw) {
            diagnostics.push(new vscode.Diagnostic(range, localize(30), vscode.DiagnosticSeverity.Warning));
        }
        if (names.has(diagram.name)) {
            diagnostics.push(new vscode.Diagnostic(range, localize(31, diagram.name), vscode.DiagnosticSeverity.Error));
        }
        names.add(diagram.name);
    }
    for (const diagnostic of diagnostics) diagnostic.source = extensionName;
    return diagnostics;
}
