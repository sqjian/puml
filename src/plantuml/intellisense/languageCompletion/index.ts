import * as vscode from 'vscode';
import { canRender } from '../../access';
import { config, RenderType } from '../../config';
import { getLanguageWords } from './generating';
import { getPredefinedLanguageWords } from './predefined';

interface LanguageCompletions {
    items: vscode.CompletionItem[];
    names: Set<string>;
}

let cache: { key: string, result: Promise<LanguageCompletions> };

export function languageCompletions(uri: vscode.Uri): Promise<LanguageCompletions> {
    // Use the requesting document's settings, including when switching workspace folders.
    const native = canRender(uri) && config.render(uri) === RenderType.Native;
    const key = native ? JSON.stringify([config.bin(uri), config.binArgs(uri)]) : 'builtin';
    if (cache?.key !== key) {
        cache = { key, result: loadCompletions(uri, native) };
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
