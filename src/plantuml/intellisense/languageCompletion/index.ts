import * as vscode from 'vscode';
import { canRender } from '../../access';
import { config } from '../../config';
import { ConfigurationError } from '../../configReader';
import { getLanguageWords } from './generating';
import { getPredefinedLanguageWords } from './predefined';

interface LanguageCompletions {
    items: vscode.CompletionItem[];
    names: Set<string>;
}

let cache: { key: string, result: Promise<LanguageCompletions> };

export function languageCompletions(uri: vscode.Uri): Promise<LanguageCompletions> {
    // Use the requesting document's settings, including when switching workspace folders.
    let key = 'builtin';
    try {
        if (canRender(uri) && config.render(uri) === 'native') {
            key = JSON.stringify([config.native.executable(uri), config.native.args(uri)]);
        }
    } catch (error) {
        // Rendering reports malformed settings. Editing must still work without launching a process.
        if (!(error instanceof ConfigurationError)) throw error;
    }
    if (cache?.key !== key) {
        cache = { key, result: loadCompletions(uri, key !== 'builtin') };
    }
    return cache.result;
}

async function loadCompletions(uri: vscode.Uri, native: boolean): Promise<LanguageCompletions> {
    const words = native ? await getLanguageWords(uri) : [];
    for (const word of getPredefinedLanguageWords()) {
        if (!words.some(w => w.name === word.name && w.kind === word.kind)) words.push(word);
    }
    const names = new Set<string>();
    const items = words.map(word => {
        names.add(word.name);
        const item = new vscode.CompletionItem(word.label, word.kind);
        item.insertText = new vscode.SnippetString(word.name);
        return item;
    });
    return { names, items };
}
