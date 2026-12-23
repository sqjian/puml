import * as assert from 'assert';
import * as vscode from 'vscode';
import { webLink } from '../src/plantuml/access';

suite('Preview content', () => {
    test('only accepts absolute web links without embedded credentials', () => {
        assert.strictEqual(webLink('https://example.org/a b'), 'https://example.org/a%20b');
        for (const link of [null, {}, '', 'file:///tmp/diagram.svg', 'command:example', '/relative', 'https://alice@example.org/']) {
            assert.strictEqual(webLink(link), undefined);
        }
    });

    test('previews an embedded diagram in a text editor', async () => {
        const doc = await vscode.workspace.openTextDocument({
            language: 'typescript', content: '/*\n@startuml\nA -> B\n@enduml\n*/',
        });
        const editor = await vscode.window.showTextDocument(doc);
        editor.selection = new vscode.Selection(2, 0, 2, 0);
        await vscode.commands.executeCommand('plantuml.preview');
        await vscode.commands.executeCommand('workbench.action.closeEditorsInOtherGroups');
    });

    test('shows Markdown source literally without a server', async () => {
        const api = await vscode.extensions.getExtension('sqjian.puml').activate();
        const md = api.extendMarkdownIt(require('markdown-it')());
        const result = md.render('~~~puml\nA -> B: List<Item> & Map\n~~~');
        assert.ok(result.includes('List&lt;Item&gt; &amp; Map'), result);
        assert.ok(!result.includes('<img'));
    });
});
