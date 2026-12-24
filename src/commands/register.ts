import { commands, Disposable } from 'vscode';
import { canRender } from '../plantuml/access';
import { commandIds } from '../plantuml/common';
import { exportDocument } from '../plantuml/exporter/exportDocument';
import { exportWorkspace } from '../plantuml/exporter/workspace';
import { extractSource } from '../plantuml/sourceExtractor/extractSource';
import { showMessagePanel } from '../plantuml/tools';
import { makeDocumentUrl } from '../plantuml/urlMaker/urlDocument';

function register<T extends unknown[]>(id: string, action: (...args: T) => Promise<void>): Disposable {
    return commands.registerCommand(id, async (...args: T) => {
        if (!canRender()) return;
        try {
            await action(...args);
        } catch (error) {
            showMessagePanel(error);
        }
    });
}

export function registerCommands(): Disposable {
    return Disposable.from(
        register(commandIds.exportCurrent, () => exportDocument(false)),
        register(commandIds.exportDocument, () => exportDocument(true)),
        register(commandIds.exportWorkspace, exportWorkspace),
        register(commandIds.urlCurrent, () => makeDocumentUrl(false)),
        register(commandIds.urlDocument, () => makeDocumentUrl(true)),
        register(commandIds.extractSource, extractSource),
    );
}
