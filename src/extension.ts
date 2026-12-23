import * as vscode from 'vscode';

import { Previewer } from './providers/previewer';
import { Symbol } from "./providers/symboler";
import { Completion } from "./providers/completion";
import { Signature } from "./providers/signature";
import { Formatter } from "./providers/formatter";
import { notifyOnNewVersion } from "./plantuml/messages";
import { outputPanel, bar } from "./plantuml/common";

import { CommandExportCurrent } from './commands/exportCurrent';
import { CommandExportDocument } from './commands/exportDocument';
import { CommandExportWorkspace } from './commands/exportWorkspace';
import { CommandURLCurrent } from './commands/urlCurrent';
import { CommandURLDocument } from './commands/urlDocument';
import { CommandExtractSource } from './commands/extractSource';
import { plantumlPlugin } from './markdown-it-plantuml/index';
import { Diagnoser } from './providers/diagnoser';

export function activate(context: vscode.ExtensionContext) {
    const { subscriptions, extension } = context;
    subscriptions.push(outputPanel, bar);
    for (const Provider of [
        CommandExportCurrent, CommandExportDocument, CommandExportWorkspace,
        CommandURLCurrent, CommandURLDocument, CommandExtractSource,
        Formatter, Symbol, Completion, Signature,
    ]) subscriptions.push(new Provider());
    subscriptions.push(new Diagnoser(extension));
    subscriptions.push(new Previewer(context.extensionUri));
    void notifyOnNewVersion(context.globalState, extension.packageJSON.version).catch(error => outputPanel.appendLine(String(error)));
    return {
        extendMarkdownIt(md: any) {
            return md.use(plantumlPlugin);
        }
    };
}
