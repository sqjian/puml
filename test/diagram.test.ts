import * as assert from 'assert';
import * as vscode from 'vscode';
import { diagramAt, diagramsOf } from '../src/plantuml/diagram';

const open = (content: string, language = 'plantuml') => vscode.workspace.openTextDocument({ language, content });

suite('Diagram lookup', () => {
    test('counts all starts including incomplete blocks, and agrees at both ends', async () => {
        const doc = await open("' @startuml\n@startuml Named\n@enduml\n\n@startuml\nA -> B\n@enduml");
        const list = diagramsOf(doc);
        assert.deepStrictEqual(list.map(d => [d.index, d.start.line, d.end.line]), [[1, 1, 2], [2, 4, 6]]);
        assert.strictEqual(list[0].name, 'Named');
        assert.strictEqual(list[1].name, list[1].fileName + '-2');
        assert.ok(!diagramAt(doc, 3));
        for (const n of [4, 5, 6]) assert.strictEqual(diagramAt(doc, n).name, list[1].name);
    });

    test('only falls back to nonempty PlantUML documents', async () => {
        for (const text of ['A -> B', '@startuml\nA -> B', 'A -> B\n@enduml']) {
            const doc = await open(text);
            assert.strictEqual(diagramsOf(doc)[0].content, text);
            assert.strictEqual(diagramAt(doc, 0).index, 0);
            assert.deepStrictEqual(diagramsOf(await open(text, 'plaintext')), []);
        }
        assert.deepStrictEqual(diagramsOf(await open('  \n ')), []);
        const partial = await open('@startuml\n@enduml\n@startuml');
        assert.strictEqual(diagramAt(partial, 2).index, 0);
    });

    test('updates names, ranges and current selection after an edit', async () => {
        const doc = await open('@startuml First\n@enduml');
        assert.strictEqual(diagramAt(doc, 0).name, 'First');
        const edit = new vscode.WorkspaceEdit();
        edit.insert(doc.uri, new vscode.Position(0, 0), '@startuml New\n@enduml\n');
        assert.ok(await vscode.workspace.applyEdit(edit));
        assert.deepStrictEqual(diagramsOf(doc).map(d => d.name), ['New', 'First']);
        assert.strictEqual(diagramAt(doc, 2).name, 'First');
    });

    test('indexes many unnamed diagrams without re-reading every prefix', async () => {
        const n = 800;
        const doc = await open(Array(n).fill('@startuml\nA -> B\n@enduml').join('\n'));
        let reads = 0;
        const counted = { uri: doc.uri, version: doc.version, lineCount: doc.lineCount, languageId: doc.languageId,
            lineAt(i: number) { reads++; return doc.lineAt(i); },
            getText(range?: vscode.Range) { return doc.getText(range); },
        } as vscode.TextDocument;
        const names = diagramsOf(counted).map(d => d.name);
        assert.strictEqual(new Set(names).size, n);
        assert.ok(reads <= doc.lineCount * 4, String(reads));
    });
});
