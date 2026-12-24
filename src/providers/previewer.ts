import * as vscode from 'vscode';
import { RenderTask } from '../plantuml/renders/interfaces';
import { Diagram } from '../plantuml/diagram/diagram';
import { currentDiagram, diagramStartAt } from '../plantuml/diagram';
import { canRender } from '../plantuml/access';
import { config } from '../plantuml/config';
import { commandIds, localize } from '../plantuml/common';
import { parseError, calculateExportPath, addFileIndex, showMessagePanel } from '../plantuml/tools';
import { exportToBuffer } from '../plantuml/exporter/exportToBuffer';
import { Preview, UI } from '../ui/ui';

export function previewImage(buffer: Buffer): string | undefined {
    const png = buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    if (!png && !buffer.subarray(0, 1024).includes('<svg')) return;
    return 'data:image/' + (png ? 'png' : 'svg+xml') + ';base64,' + buffer.toString('base64');
}

export class Previewer implements vscode.Disposable {
    private readonly command = vscode.commands.registerCommand(commandIds.preview, () => this.update(true));
    private readonly ui: UI;

    constructor(extension: vscode.Uri) {
        this.ui = new UI(vscode.Uri.joinPath(extension, 'templates'), () => this.close());
    }
    private watchers: vscode.Disposable[] = [];
    private rendered?: Diagram;
    private task?: RenderTask;
    private timer?: NodeJS.Timeout;

    private async update(reveal = false) {
        const diagram = currentDiagram();
        if (!diagram || !canRender(diagram.parentUri)) return;
        const changed = !this.rendered?.isEqual(diagram);
        this.cancel();
        this.rendered = diagram;
        if (!this.watchers.length) this.watch();
        const view: Preview = {
            id: JSON.stringify([diagram.parentUri.toString(), diagram.start.line]),
            pages: [],
            settings: {
                showSnapIndicators: config.preview.snapIndicators(),
                swapMouseButtons: config.preview.swapMouseButtons(),
            }
        };
        try {
            if (changed || reveal) this.ui.show({ ...view, processing: true }, reveal);
            const task = this.task = exportToBuffer(diagram, 'svg');
            if (changed && diagram.parentUri.scheme === 'file') void this.showCached(diagram, view, task);
            try {
                const result = await task.promise;
                if (this.task !== task) return;
                // The renderer returns all image pages followed by their optional maps.
                view.pages = result.slice(0, diagram.pageCount).map((image, i) => {
                    const src = previewImage(image);
                    if (!src) throw new Error(localize(54, 'svg'));
                    return { src, map: result[diagram.pageCount + i]?.toString() };
                });
            } catch (error) {
                if (this.task !== task) return;
                const err = parseError(error)[0];
                const src = err.out && previewImage(err.out);
                view.pages = src ? [{ src }] : [];
                view.error = err.error;
            } finally {
                if (this.task === task) this.task = undefined;
            }
            this.ui.show(view);
        } catch (error) {
            showMessagePanel(error);
        }
    }

    // Loading a previous export is optional and must never delay or replace the live result.
    private async showCached(diagram: Diagram, view: Preview, task: RenderTask) {
        for (const format of ['svg', 'png']) {
            if (this.task !== task || !canRender(diagram.parentUri)) return;
            try {
                const base = calculateExportPath(diagram, format);
                if (!base) return;
                const file = addFileIndex(base, 0, diagram.pageCount);
                const bytes = await vscode.workspace.fs.readFile(vscode.Uri.file(file));
                if (this.task !== task) return;
                const src = previewImage(Buffer.from(bytes));
                if (!src) continue;
                this.ui.show({ ...view, pages: [{ src }], processing: true });
                return;
            } catch {
                // Missing or unreadable cache entries are normal on the first preview.
            }
        }
    }

    private cancel() {
        clearTimeout(this.timer);
        this.task?.cancel();
        this.task = undefined;
    }

    private watch() {
        const schedule = () => {
            this.cancel();
            const editor = vscode.window.activeTextEditor;
            this.timer = setTimeout(() => {
                if (editor === vscode.window.activeTextEditor) void this.update();
            }, 500);
        };
        this.watchers.push(
            vscode.workspace.onDidChangeTextDocument(e => {
                if (e.contentChanges.length && config.preview.autoUpdate() && e.document === vscode.window.activeTextEditor?.document) schedule();
            }),
            vscode.window.onDidChangeTextEditorSelection(e => {
                if (!config.preview.autoUpdate() || e.textEditor !== vscode.window.activeTextEditor) return;
                const { document, selection } = e.textEditor;
                const start = diagramStartAt(document, selection.anchor.line);
                if (start !== undefined && (document !== this.rendered?.document || start !== this.rendered.start.line)) schedule();
            }),
        );
    }

    private close() {
        this.cancel();
        this.rendered = undefined;
        this.watchers.splice(0).forEach(d => d.dispose());
    }

    dispose() {
        this.close();
        this.command.dispose();
        this.ui.dispose();
    }
}
