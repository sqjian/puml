import type * as vscode from 'vscode';
import { diagramAt } from '../diagram/tools';
import { Diagram } from '../diagram/diagram';

const declaration = /!(?:define|definelong)\s+(\w+)(\()?/i;

// Scan once, including during edits where a quote or closing parenthesis is missing.
function parameters(text: string, start: number, cursor = start) {
    const values: string[] = [];
    let quoted = false;
    let depth = 0;
    let active = 0;
    let end = start;
    for (; end < text.length; end++) {
        const char = text[end];
        if (quoted && char === '\\') {
            if (end + 1 < text.length) end++;
        } else if (char === '"') {
            quoted = !quoted;
        } else if (!quoted) {
            if (char === '(') depth++;
            if (char === ')' && depth-- === 0) break;
            if (char === ',' && !depth) {
                values.push(text.slice(start, end).trim());
                start = end + 1;
                if (end < cursor) active++;
            }
        }
    }
    const last = text.slice(start, end).trim();
    if (last || values.length) values.push(last);
    return { values, active, end };
}

export function macrosOf(target: vscode.TextDocument | Diagram, position: vscode.Position): MacroDefinition[] {
    const diagram = target instanceof Diagram ? target : diagramAt(target, position);
    if (!diagram) return [];
    const definitions = new Map<string, string[][]>();
    for (const line of diagram.lines) {
        const match = declaration.exec(line);
        if (!match) continue;
        const name = match[1];
        const args = match[2] && parameters(line, match.index + match[0].length);
        // Keep incomplete definitions available by name, without inventing a signature.
        const params = args && args.end < line.length && args.values.every(Boolean) ? args.values : [];
        const signatures = definitions.get(name);
        if (signatures) signatures.push(params);
        else definitions.set(name, [params]);
    }
    return Array.from(definitions, ([name, signatures]) => new MacroDefinition(name, signatures));
}

export interface MacroCallInfo {
    macroName: string;
    availableParameters: number;
    activeParameter: number;
}

export function macroCallOf(line: vscode.TextLine, position: number): MacroCallInfo | undefined {
    if (declaration.test(line.text)) return;
    const call = /\b(\w+)\(/g;
    let match: RegExpExecArray;
    while ((match = call.exec(line.text)) && match.index <= position) {
        const { values, active, end } = parameters(line.text, call.lastIndex, position);
        if (position <= end + 1) {
            return { macroName: match[1], availableParameters: values.length, activeParameter: active };
        }
        call.lastIndex = end + 1;
    }
}

export class MacroDefinition {
    constructor(readonly name: string, private readonly signatures: string[][]) {
        signatures.sort((a, b) => a.length - b.length);
    }

    getSignatures(): readonly string[][] {
        return this.signatures;
    }

    getDetailLabel(): string {
        const count = this.signatures.length - 1;
        const suffix = count ? ' (+' + count + ' overload' + (count === 1 ? '' : 's') + ')' : '';
        return this.getSignatureLabel(this.signatures[0]) + suffix;
    }

    getSignatureLabel(params: string[]): string {
        return params.length ? this.name + '(' + params.join(', ') + ')' : this.name;
    }
}
