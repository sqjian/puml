import * as vscode from 'vscode';
import { randomBytes } from 'crypto';
import { showMessagePanel } from '../plantuml/tools';
import { canRender, webLink } from '../plantuml/access';
import { localize, previewViewType } from '../plantuml/common';

export interface Preview {
    id: string;
    pages: { src: string; map?: string }[];
    error?: string;
    processing?: boolean;
    settings: { swapMouseButtons: boolean; showSnapIndicators: boolean };
}

function escapeHtml(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export class UI implements vscode.Disposable {
    private panel?: vscode.WebviewPanel;
    private latest?: Preview;
    private template?: Thenable<string>;

    constructor(private readonly root: vscode.Uri, private readonly onClose: () => void) { }

    show(preview: Preview, reveal = false) {
        this.latest = preview;
        if (this.panel) {
            if (reveal && !this.panel.visible) this.panel.reveal(undefined, true);
            void this.panel.webview.postMessage(preview);
            return;
        }
        const panel = this.panel = vscode.window.createWebviewPanel(
            previewViewType, localize(17),
            { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
            { enableScripts: true, enableCommandUris: false, localResourceRoots: [this.root] }
        );
        panel.onDidDispose(() => {
            this.panel = undefined;
            this.latest = undefined;
            this.onClose();
        });
        panel.webview.onDidReceiveMessage(message => {
            if (panel !== this.panel || !canRender()) return;
            if (message?.action === 'ready') {
                // A hidden panel can be recreated. Replay only its latest state.
                if (this.latest) void panel.webview.postMessage(this.latest);
            } else if (message?.action === 'openExternalLink') {
                const href = webLink(message.href);
                if (href) void vscode.env.openExternal(vscode.Uri.parse(href, true));
            }
        });
        this.template ??= vscode.workspace.fs.readFile(vscode.Uri.joinPath(this.root, 'preview.html'))
            .then(bytes => Buffer.from(bytes).toString('utf8'));
        this.template.then(template => {
            if (panel === this.panel) panel.webview.html = this.html(panel.webview, template);
        }, error => {
            this.template = undefined;
            if (panel !== this.panel) return;
            panel.dispose();
            showMessagePanel(error);
        });
    }

    private html(webview: vscode.Webview, template: string): string {
        // Substitute only extension assets and localized labels. Diagram data never enters HTML.
        const nonce = randomBytes(18).toString('base64');
        const root = webview.asWebviewUri(this.root).toString();
        return template.replaceAll('${cspSource}', webview.cspSource)
            .replaceAll('${nonce}', nonce)
            .replaceAll('${root}', escapeHtml(root))
            .replace(/\$\{localize\((\d+)\)\}/g, (_, index) => escapeHtml(localize(Number(index))));
    }

    dispose() {
        this.panel?.dispose();
    }
}
