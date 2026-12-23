import type { Token } from 'markdown-it';

export const diagramToken = 'puml.diagram';
const labels = new Set(['plantuml', 'puml', 'uml', '{plantuml}', '{puml}', '{uml}']);

function isPlantUmlFence(token: Token): boolean {
    return token.type === 'fence' && labels.has(token.info.trimStart().split(/\s+/, 1)[0]);
}

export function plantumlWorker(state: { tokens: Token[] }) {
    for (const token of state.tokens) {
        if (!isPlantUmlFence(token)) continue;
        token.type = diagramToken;
        token.tag = 'img';
    }
}
