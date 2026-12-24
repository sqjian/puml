import * as assert from 'assert';
import { randomBytes } from 'crypto';
import * as vscode from 'vscode';

suite('Preview zoom', () => {
    async function runInWebview<T>(script: string): Promise<T> {
        const extension = vscode.extensions.getExtension('sqjian.puml');
        const templates = vscode.Uri.joinPath(extension.extensionUri, 'templates');
        const panel = vscode.window.createWebviewPanel('puml.zoomTest', 'Zoom test', vscode.ViewColumn.Active,
            { enableScripts: true, localResourceRoots: [templates] });
        try {
            const { webview } = panel;
            const root = webview.asWebviewUri(templates);
            const nonce = randomBytes(18).toString('base64');
            const result = new Promise<T>(resolve => webview.onDidReceiveMessage(resolve));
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
                <script nonce="${nonce}" src="${root}/js/cursor.js"></script>
                <script nonce="${nonce}">
                    function saveStatus() {}
                    window.onload = () => {
                        const api = acquireVsCodeApi();
                        ${script}
                    };
                </script>`;
            return await result;
        } finally {
            panel.dispose();
        }
    }

    test('applies each toolbar click immediately and keeps the diagram centered', async () => {
        const samples = await runInWebview<number[][]>(`
            new Zoom({}).reset();
            const samples = [];
            // Read layout in the click's turn so the test needs no timing threshold.
            for (const id of ['btnZoomIn', 'btnZoomIn', 'btnZoomIn', 'btnZoomOut', 'btnZoomToggle']) {
                document.getElementById(id).click();
                const { left, width } = document.getElementById('image').getBoundingClientRect();
                samples.push([width / innerWidth, left + width / 2 - innerWidth / 2]);
            }
            api.postMessage(samples);
        `);
        assert.deepStrictEqual(samples.map(([scale]) => +scale.toFixed(3)), [1.2, 1.44, 1.728, 1.44, 1]);
        assert.ok(samples.every(([, offset]) => Math.abs(offset) < 3), 'the center moved during zoom');
    });

    test('updates the stationary zoom cursor on Alt down, Alt up and loss of focus', async () => {
        const cursors = await runInWebview<string[]>(`
            addCursorManager({});
            const image = document.getElementById('image');
            const cursor = () => getComputedStyle(image).cursor;
            function alt(down) {
                window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: 'Alt', altKey: down }));
                return cursor();
            }
            const samples = [cursor()];
            image.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
            samples.push(alt(true), alt(false));
            image.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, altKey: true }));
            samples.push(cursor());
            window.dispatchEvent(new Event('blur'));
            samples.push(cursor());
            image.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 2, buttons: 2 }));
            samples.push(alt(true), alt(false));
            api.postMessage(samples);
        `);
        assert.deepStrictEqual(cursors, [
            'zoom-in', 'zoom-out', 'zoom-in',
            'zoom-out', 'zoom-in',
            'grabbing', 'grabbing',
        ]);
    });

    test('applies swapped mouse buttons without waiting for mouse movement', async () => {
        const cursors = await runInWebview<string[]>(`
            const settings = {};
            const updateCursor = addCursorManager(settings);
            const image = document.getElementById('image');
            const cursor = () => getComputedStyle(image).cursor;
            settings.swapMouseButtons = true;
            updateCursor();
            const samples = [cursor()];
            image.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 2, buttons: 2 }));
            samples.push(cursor());
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt', altKey: true }));
            samples.push(cursor());
            image.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 2, altKey: true }));
            samples.push(cursor());
            api.postMessage(samples);
        `);
        assert.deepStrictEqual(cursors, ['grab', 'zoom-in', 'zoom-out', 'grab']);
    });
});
