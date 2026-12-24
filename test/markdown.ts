import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';

const labels = ['puml', 'plantuml', 'uml', '{puml}', '{plantuml}', '{uml}'];
const examples = ['```', '~~~'].flatMap(fence => labels.flatMap(label => [
    fence + label, fence + '  ' + label + '\twidth="400px"', fence + label + ' title'
]));
const unrelated = ['```myplantuml', '~~~plantumljs', '```{puml', '~~~uml}', '```js\nplantuml', '~~~\npuml'];

function block(open: string) {
    return [open, '@startuml', 'A -> B: Hello', '@enduml', open.slice(0, 3), ''].join('\n');
}

export function checkMarkdownPreview(md: any, server?: string) {
    for (const open of examples) {
        const html = md.render(block(open));
        if (server) {
            assert.ok(html.includes('src="' + server + '/svg/'), open + '\n' + html);
        } else {
            assert.ok(html.includes('puml.server.url') && html.includes('A -&gt; B: Hello') && !html.includes('<img'),
                open + '\n' + html);
        }
    }
    for (const open of unrelated) {
        const html = md.render(block(open));
        assert.ok(!html.includes('<img') && !html.includes('puml.server.url'), open + '\n' + html);
    }
}

// Ask the running editor to tokenize a real Markdown file with the installed grammar.
export async function checkMarkdownHighlighting() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'puml-grammar-'));
    try {
        const file = path.join(dir, 'fences.md');
        const cases = [...examples, ...unrelated];
        fs.writeFileSync(file, cases.map((open, i) => block(open).replace('@startuml', '@startuml sample' + i)).join('\n'));
        const tokens = await vscode.commands.executeCommand<{ c: string, t: string }[]>(
            '_workbench.captureSyntaxTokens', vscode.Uri.file(file));
        const names = tokens.filter(token => token.t.includes('entity.name.function.diagram.source.wsd'));
        assert.deepStrictEqual(names.map(token => token.c), examples.map((_, i) => 'sample' + i));
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
}
