// Runs inside the minimum supported host as well as stable. No Mocha or source imports.
import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

async function waitFor(check: () => boolean, description: string) {
    for (let i = 0; i < 100; i++) {
        if (check()) return;
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.fail(description);
}

async function showMarkdownPreview() {
    const uri = vscode.Uri.joinPath(vscode.workspace.workspaceFolders[0].uri, 'sample.md');
    fs.writeFileSync(uri.fsPath, '~~~plantuml\n@startuml\nA -> B\n@enduml\n~~~');
    const document = await vscode.workspace.openTextDocument(uri);
    await vscode.window.showTextDocument(document);
    await vscode.commands.executeCommand('markdown.showPreview', uri);
}

export async function run() {
    const scenario = process.env.PUML_SCENARIO;
    console.log('[test]', scenario, vscode.version, process.versions.node);
    if (/^\d+\.\d+\.\d+$/.test(process.env.VSCODE_VERSION || '')) {
        assert.strictEqual(vscode.version, process.env.VSCODE_VERSION);
    }
    const ext = vscode.extensions.getExtension('sqjian.puml');
    assert.ok(ext);
    assert.strictEqual(fs.realpathSync(ext.extensionPath), fs.realpathSync(process.env.EXTENSION_PATH));
    const manifest = ext.packageJSON;
    assert.strictEqual(manifest.engines.vscode, '^1.74.0');
    assert.strictEqual(manifest.capabilities.virtualWorkspaces.supported, 'limited');
    const shortcut = manifest.contributes.keybindings.find(binding => binding.command === 'plantuml.preview');
    assert.strictEqual(shortcut.key.toLowerCase(), 'alt+d');
    assert.strictEqual(shortcut.when, 'editorTextFocus && isWorkspaceTrusted');
    assert.strictEqual(ext.isActive, false, 'expected a cold extension host');
    const start = Date.now();
    if (scenario === 'command') {
        assert.strictEqual(vscode.window.activeTextEditor, undefined);
        await vscode.commands.executeCommand('plantuml.preview');
        await vscode.commands.executeCommand('plantuml.URLCurrent');
        await vscode.commands.executeCommand('plantuml.URLDocument');
    } else if (scenario === 'markdown') {
        await showMarkdownPreview();
    } else {
        const source = path.resolve(__dirname, '../../test/testFixture/macros.puml');
        const uri = vscode.Uri.joinPath(vscode.workspace.workspaceFolders[0].uri, 'macros.puml');
        fs.copyFileSync(source, uri.fsPath);
        const doc = await vscode.workspace.openTextDocument(uri);
        await vscode.window.showTextDocument(doc);
        assert.strictEqual(doc.languageId, 'plantuml');
        await waitFor(() => ext.isActive, 'language did not activate extension');
        const items = await vscode.commands.executeCommand<vscode.CompletionList>(
            'vscode.executeCompletionItemProvider', uri, new vscode.Position(11, 1));
        assert.ok(items.items.some(i => i.label === 'simple_macro'));
        if (scenario === 'restricted') {
            assert.strictEqual(vscode.workspace.isTrusted, false);
            assert.ok(items.items.some(i => i.label === 'actor'));
            assert.ok(!items.items.some(i => i.label === 'native_test_keyword'));
            const signatures = await vscode.commands.executeCommand<vscode.SignatureHelp>(
                'vscode.executeSignatureHelpProvider', uri, new vscode.Position(12, 23));
            assert.strictEqual(signatures.signatures.length, 2);
            const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
                'vscode.executeDocumentSymbolProvider', uri);
            assert.ok(symbols.some(symbol => symbol.name === 'macro_tests'));
            const sample = vscode.Uri.joinPath(vscode.workspace.workspaceFolders[0].uri, 'format.puml');
            fs.writeFileSync(sample.fsPath, '@startuml\n        A -> B\n@enduml');
            await vscode.workspace.openTextDocument(sample);
            await waitFor(() => vscode.languages.getDiagnostics(sample).some(d => d.severity === vscode.DiagnosticSeverity.Warning),
                'expected a diagnostic for the unnamed diagram');
            const edits = await vscode.commands.executeCommand<vscode.TextEdit[]>(
                'vscode.executeFormatDocumentProvider', sample, { tabSize: 4, insertSpaces: true });
            assert.ok(edits.some(edit => edit.range.start.line === 1), 'expected an indentation change');
            const md = ext.exports.extendMarkdownIt(require('markdown-it')());
            const html = md.render('~~~plantuml\n@startuml\nA -> B: List<Item> & Map\n@enduml\n~~~');
            assert.ok(html.includes('List&lt;Item&gt; &amp; Map'), html);
            assert.ok(!html.includes('<img'));
            for (const { command } of ext.packageJSON.contributes.commands) {
                await vscode.commands.executeCommand(command);
            }
            await showMarkdownPreview();
            assert.strictEqual(vscode.workspace.isTrusted, false);
            assert.ok(!fs.existsSync(process.env.PUML_TEST_MARKER));
            assert.ok(!fs.existsSync(path.join(path.dirname(uri.fsPath), 'out')));
        }
    }
    await waitFor(() => ext.isActive, 'extension did not activate for ' + scenario);
    console.log('[test] cold scenario completed in', Date.now() - start, 'ms');
    assert.strictEqual(typeof ext.exports.extendMarkdownIt, 'function');
    const commands = await vscode.commands.getCommands();
    for (const { command } of ext.packageJSON.contributes.commands) assert.ok(commands.includes(command), command);
}
