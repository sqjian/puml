import * as assert from 'assert';
import * as fs from 'fs';
import * as vscode from 'vscode';
import { performance } from 'perf_hooks';
import { Diagram } from '../src/plantuml/diagram/diagram';
import { executeExports } from '../src/plantuml/exporter/execute';
import { getDiagramURIComponent } from '../src/plantuml/plantumlURL';
import { makeDiagramUrl } from '../src/plantuml/urlMaker/urlMaker';
import { diagnosticsOf } from '../src/providers/diagnoser';

// Check output outside the timed interval. Leave machine-dependent timing thresholds out of CI.
async function measure<T>(name: string, count: number, action: () => T | Thenable<T>, check: (result: T) => void) {
    const samples: number[] = [];
    check(await action());
    for (let i = 0; i < count; i++) {
        const start = performance.now();
        const result = await action();
        samples.push(Number((performance.now() - start).toFixed(3)));
        check(result);
    }
    const median = [...samples].sort((a, b) => a - b)[Math.floor(count / 2)];
    console.log('BENCH ' + JSON.stringify({ name, medianMs: median, samplesMs: samples }));
}

export async function run() {
    const native = Boolean(process.env.PLANTUML_TEST_BIN);
    console.log('BENCH ' + JSON.stringify({ vscode: vscode.version, node: process.versions.node,
        executable: native ? process.env.PLANTUML_TEST_BIN : 'test stand-in' }));
    await vscode.extensions.getExtension('sqjian.puml').activate();
    const open = (content: string) => vscode.workspace.openTextDocument({ language: 'plantuml', content });
    const doc = await open('@startuml\n!define paint(backgroundColor, titleColor, )\nA -> B: hello\n@enduml');
    await vscode.window.showTextDocument(doc);
    const cursor = new vscode.Position(1, doc.lineAt(1).text.length - 1);
    await measure('completion', 5, () => vscode.commands.executeCommand<vscode.CompletionList>(
        'vscode.executeCompletionItemProvider', doc.uri, cursor),
        result => assert.ok(result.items.some(item => item.label === 'paint')));

    const many = await open(Array(800).fill('@startuml\nA -> B: hello\n@enduml').join('\n'));
    await measure('diagnostics-800', 7, () => diagnosticsOf(many), diagnostics => {
        assert.strictEqual(diagnostics.length, 800);
        assert.ok(diagnostics.every(d => d.severity === vscode.DiagnosticSeverity.Warning));
    });

    const body = '@startuml\n' + Array.from({ length: 2000 }, (_, i) =>
        (i > 0 && i % 100 === 0 ? 'newpage\n' : '') + 'Client -> Service: request ' + i).join('\n') + '\n@enduml';
    assert.strictEqual(Buffer.byteLength(body), 63059);
    const encoded = getDiagramURIComponent(body);
    await measure('urls-20', 7, () => makeDiagramUrl(new Diagram(body), 'svg', undefined), result => {
        assert.strictEqual(result.urls.length, 20);
        result.urls.forEach((url, i) =>
            assert.strictEqual(url, 'http://127.0.0.1:5000/svg/' + (i ? i + '/' : '') + encoded));
    });

    const root = vscode.workspace.workspaceFolders[0].uri;
    await vscode.workspace.getConfiguration('puml').update('render', 'native', vscode.ConfigurationTarget.Global);
    const files = Array.from({ length: 9 }, (_, i) => {
        const uri = vscode.Uri.joinPath(root, 'unit' + i + '.puml');
        fs.writeFileSync(uri.fsPath, '@startuml Unit' + i + '\nA -> B: test' + i + '\n@enduml');
        return { uri, format: 'svg' };
    });
    await Promise.all(files.map(file => vscode.workspace.openTextDocument(file.uri)));
    await measure(native ? 'native-9' : 'stand-in-9', 5, () => executeExports(files), results => {
        assert.strictEqual(results.length, 9);
        assert.strictEqual(new Set(results.flatMap(r => r.files)).size, 9);
        results.forEach((result, i) => {
            assert.strictEqual(result.status, 'success', result.errors.join('\n'));
            assert.ok(fs.readFileSync(result.files[0], 'utf8').includes('test' + i));
        });
    });
}
