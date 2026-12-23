import * as vscode from 'vscode';
import { randomBytes } from 'crypto';
import { readFileSync } from 'fs';
import { canRender, webLink } from '../plantuml/access';
import { localize } from '../plantuml/common';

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
    private template?: string;

    constructor(private readonly root: vscode.Uri, private readonly onClose: () => void) { }

    show(preview: Preview, reveal = false) {
        this.latest = preview;
        if (this.panel) {
            if (reveal && !this.panel.visible) this.panel.reveal(undefined, true);
            void this.panel.webview.postMessage(preview);
            return;
        }
        const panel = this.panel = vscode.window.createWebviewPanel(
            'plantuml.preview', localize(17, null),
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
        panel.webview.html = this.html(panel.webview);
    }

    private html(webview: vscode.Webview): string {
        // Substitute only extension assets and localized labels. Diagram data never enters HTML.
        this.template ??= readFileSync(vscode.Uri.joinPath(this.root, 'preview.html').fsPath, 'utf8');
        const nonce = randomBytes(18).toString('base64');
        const root = webview.asWebviewUri(this.root).toString();
        return this.template.replaceAll('${cspSource}', webview.cspSource)
            .replaceAll('${nonce}', nonce)
            .replaceAll('${root}', escapeHtml(root))
            .replace(/\$\{localize\((\d+), null\)\}/g, (_, index) => escapeHtml(localize(Number(index), null)));
    }

    dispose() {
        this.panel?.dispose();
    }
}
