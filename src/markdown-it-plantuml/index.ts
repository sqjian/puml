import { renderHtml } from './render';
import { plantumlWorker } from './rule';

export function plantumlPlugin(md: any) {
    md.renderer.rules.plantuml = (tokens: any[], index: number) => renderHtml(tokens[index].content, md.utils.escapeHtml);
    md.core.ruler.push("plantuml", plantumlWorker);
}