import * as vscode from 'vscode';

import { requireRenderAccess } from '../access';
import { Diagram } from '../diagram/diagram';
import { localize } from '../common';
import { config } from '../config';
import { DiagramSource } from '../plantumlURL';

export interface DiagramURL {
    name: string;
    urls: string[];
}

export function makeDiagramsUrl(diagrams: Diagram[], format: string, bar: vscode.StatusBarItem): DiagramURL[] {
    return diagrams.map(diagram => makeDiagramUrl(diagram, format, bar));
}

export function makeDiagramUrl(diagram: Diagram, format: string, bar: vscode.StatusBarItem): DiagramURL {
    if (bar) {
        bar.show();
        bar.text = localize(16, diagram.name);
    }
    requireRenderAccess(diagram.parentUri);
    const server = config.server.url(diagram.parentUri);
    const source = new DiagramSource(diagram);
    return {
        name: diagram.name,
        urls: Array.from({ length: diagram.pageCount }, (_, i) => source.url(server, format, i))
    };
}
