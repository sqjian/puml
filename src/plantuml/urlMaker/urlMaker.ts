import * as vscode from 'vscode';

import { requireRenderAccess } from '../access';
import { Diagram } from '../diagram/diagram';
import { localize } from '../common';
import { config } from '../config';
import { makePlantUmlUrl } from '../plantumlURL';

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
    const server = config.server(diagram.parentUri);
    return {
        name: diagram.name,
        urls: [...Array(diagram.pageCount).keys()].map(index => makePlantUmlUrl(server, diagram, format, index))
    };
}
