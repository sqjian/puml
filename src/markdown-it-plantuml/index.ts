import type { Token } from 'markdown-it';
import type { Uri } from 'vscode';
import { renderHtml } from './render';
import { diagramToken, plantumlWorker } from './rule';

export function plantumlPlugin(md: any) {
    md.renderer.rules[diagramToken] = (tokens: Token[], index: number, _options: unknown, env?: { currentDocument?: Uri }) =>
        renderHtml(tokens[index].content, md.utils.escapeHtml, env?.currentDocument);
    md.core.ruler.push(diagramToken, plantumlWorker);
}
