import * as assert from 'assert';
import { randomBytes } from 'crypto';
import * as vscode from 'vscode';

suite('Preview zoom', () => {
    test('applies each toolbar click immediately and keeps the diagram centered', async () => {
        const extension = vscode.extensions.getExtension('sqjian.puml');
        const templates = vscode.Uri.joinPath(extension.extensionUri, 'templates');
        const panel = vscode.window.createWebviewPanel('puml.zoomTest', 'Zoom test', vscode.ViewColumn.Active,
            { enableScripts: true, localResourceRoots: [templates] });
        try {
            const { webview } = panel;
            const root = webview.asWebviewUri(templates);
            const nonce = randomBytes(18).toString('base64');
            const result = new Promise<number[][]>(resolve => webview.onDidReceiveMessage(resolve));
            webview.html = `<!doctype html>
                <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:;
                    style-src ${webview.cspSource}; font-src ${webview.cspSource}; script-src 'nonce-${nonce}'">
                <link rel="stylesheet" href="${root}/css/preview.css">
                <div id="image-container">
                    <img id="image" src="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='4096' height='4096'/>">
                </div>
                <div id="ctrl-container">
                    <button id="btnZoomIn"></button><button id="btnZoomOut"></button>
                    <button id="btnZoomToggle"><i id="icon-toggle"></i></button><button id="btnCopy"></button>
                </div>
                <script nonce="${nonce}" src="${root}/js/clickEvent.js"></script>
                <script nonce="${nonce}" src="${root}/js/zoom.js"></script>
                <script nonce="${nonce}">
                    function saveStatus() {}
                    window.onload = () => {
                        new Zoom({}).reset();
                        const samples = [];
                        // Read layout in the click's turn so the test needs no timing threshold.
                        for (const id of ['btnZoomIn', 'btnZoomIn', 'btnZoomIn', 'btnZoomOut', 'btnZoomToggle']) {
                            document.getElementById(id).click();
                            const { left, width } = document.getElementById('image').getBoundingClientRect();
                            samples.push([width / innerWidth, left + width / 2 - innerWidth / 2]);
                        }
                        acquireVsCodeApi().postMessage(samples);
                    };
                </script>`;
            const samples = await result;
            assert.deepStrictEqual(samples.map(([scale]) => +scale.toFixed(3)), [1.2, 1.44, 1.728, 1.44, 1]);
            assert.ok(samples.every(([, offset]) => Math.abs(offset) < 3), 'the center moved during zoom');
        } finally {
            panel.dispose();
        }
    });
});
