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

    for (const language of ['typescript', 'java', 'markdown', 'plantuml']) {
        test('previews an embedded diagram in ' + language, async () => {
            const doc = await vscode.workspace.openTextDocument({
                language, content: '/*\n@startuml\nA -> B\n@enduml\n*/',
            });
            const editor = await vscode.window.showTextDocument(doc);
            editor.selection = new vscode.Selection(2, 0, 2, 0);
            await vscode.commands.executeCommand('plantuml.preview');
            const groups = vscode.window.tabGroups;
            const preview = () => groups.all.flatMap(group => group.tabs).find(tab =>
                tab.input instanceof vscode.TabInputWebview && tab.input.viewType.includes('plantuml.preview'));
            for (let i = 0; i < 30 && !preview(); i++) await new Promise(resolve => setTimeout(resolve, 50));
            const tab = preview();
            assert.ok(tab, 'expected a preview tab');
            assert.ok(await groups.close(tab, true));
        });
    }

    test('shows Markdown source literally without a server', async () => {
        const api = await vscode.extensions.getExtension('sqjian.puml').activate();
        const md = api.extendMarkdownIt(require('markdown-it')());
        const result = md.render('~~~puml\nA -> B: List<Item> & Map\n~~~');
        assert.ok(result.includes('List&lt;Item&gt; &amp; Map'), result);
        assert.ok(!result.includes('<img'));
    });
});
