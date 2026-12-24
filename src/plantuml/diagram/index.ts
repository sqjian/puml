import * as vscode from 'vscode';
import { languageId } from '../common';
import { Diagram, diagramEndReg, diagramStartReg } from './diagram';

interface Marker {
    line: number;
    start: boolean;
    end: boolean;
    index: number;
}

interface DiagramRange {
    start: number;
    end: number;
    index: number;
}

// Cache boundaries only. External includes and rendering settings can change independently.
class DiagramIndex {
    readonly version: number;
    readonly markers: Marker[] = [];
    private readonly fallback?: DiagramRange;

    constructor(document: vscode.TextDocument) {
        this.version = document.version;
        let count = 0;
        let nonempty = false;
        for (let line = 0; line < document.lineCount; line++) {
            const text = document.lineAt(line).text;
            nonempty ||= !!text.trim();
            const start = diagramStartReg.test(text);
            const end = diagramEndReg.test(text);
            if (start || end) this.markers.push({ line, start, end, index: count });
            if (start) count++;
        }
        if (nonempty && document.languageId === languageId) {
            this.fallback = { start: 0, end: document.lineCount - 1, index: 0 };
        }
    }

    at(line: number): DiagramRange | undefined {
        let low = 0;
        let high = this.markers.length;
        while (low < high) {
            const mid = (low + high) >>> 1;
            if (this.markers[mid].line < line) low = mid + 1;
            else high = mid;
        }
        return this.between(line, low);
    }

    // A marker on the cursor line can be either boundary. Never look past
    // another start/end to complete a partial diagram.
    between(line: number, next: number): DiagramRange | undefined {
        const current = this.markers[next]?.line === line ? this.markers[next] : undefined;
        const left = current?.start ? current : this.markers[next - 1];
        const right = current?.end ? current : this.markers[current ? next + 1 : next];
        if ((left && !left.start) || (right && !right.end)) return;
        if (!left || !right) return this.fallback;
        return { start: left.line, end: right.line, index: left.index };
    }
}

const indexes = new WeakMap<vscode.TextDocument, DiagramIndex>();

function indexOf(document: vscode.TextDocument): DiagramIndex {
    let index = indexes.get(document);
    if (!index || index.version !== document.version) {
        index = new DiagramIndex(document);
        indexes.set(document, index);
    }
    return index;
}

function read(document: vscode.TextDocument, range: DiagramRange): Diagram {
    const start = new vscode.Position(range.start, 0);
    const end = document.lineAt(range.end).range.end;
    return new Diagram(document.getText(new vscode.Range(start, end)), document, start, end, range.index);
}

export function currentDiagram(): Diagram | undefined {
    const editor = vscode.window.activeTextEditor;
    if (editor) return diagramAt(editor.document, editor.selection.anchor);
}

export function diagramStartAt(document: vscode.TextDocument, line: number): number | undefined {
    return indexOf(document).at(line)?.start;
}

export function diagramAt(document: vscode.TextDocument, position: number | vscode.Position): Diagram | undefined {
    const range = indexOf(document).at(typeof position === 'number' ? position : position.line);
    if (range) return read(document, range);
}

export function diagramsOf(document: vscode.TextDocument): Diagram[] {
    const index = indexOf(document);
    const diagrams: Diagram[] = [];
    for (const [i, marker] of index.markers.entries()) {
        if (!marker.start) continue;
        const range = index.between(marker.line, i);
        if (range) diagrams.push(read(document, range));
    }
    if (!diagrams.length) {
        const fallback = index.at(0);
        if (fallback) diagrams.push(read(document, fallback));
    }
    return diagrams;
}
