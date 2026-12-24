import { Selection, TextEditor } from 'vscode';
import { diagramAt, diagramsOf } from '../plantuml/diagram';
import type { Diagram } from '../plantuml/diagram/diagram';

export function selectDiagrams(editor: TextEditor, all: boolean): Diagram[] {
    if (all) return diagramsOf(editor.document);
    const diagram = diagramAt(editor.document, editor.selection.anchor);
    if (!diagram) return [];
    editor.selection = new Selection(diagram.start, diagram.end);
    return [diagram];
}
