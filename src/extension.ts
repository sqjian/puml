import * as vscode from 'vscode';

import { Previewer } from './providers/previewer';
import { SymbolProvider, symbolSelector } from "./providers/symboler";
import { Completion } from "./providers/completion";
import { Signature } from "./providers/signature";
import { notifyOnNewVersion } from "./plantuml/messages";
import { outputPanel, bar, languageId } from "./plantuml/common";

import { registerCommands } from './commands/register';
import { plantumlPlugin } from './markdown-it-plantuml/index';
import { Diagnoser } from './providers/diagnoser';

export function activate(context: vscode.ExtensionContext) {
    const { subscriptions, extension } = context;
    const selector = { scheme: '*', language: languageId };
    subscriptions.push(
        outputPanel, bar, registerCommands(),
        vscode.languages.registerDocumentSymbolProvider(symbolSelector, new SymbolProvider()),
        vscode.languages.registerCompletionItemProvider(selector, new Completion()),
        vscode.languages.registerSignatureHelpProvider(selector, new Signature(), '(', ','),
        new Diagnoser(), new Previewer(context.extensionUri),
    );
    void notifyOnNewVersion(context.globalState, extension.packageJSON.version).catch(error => outputPanel.appendLine(String(error)));
    return {
        extendMarkdownIt(md: any) {
            return md.use(plantumlPlugin);
        }
    };
}
