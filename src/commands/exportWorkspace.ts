import * as vscode from 'vscode';
import { Command } from './common';
import { exportWorkspace } from '../plantuml/exporter/workspace';

export class CommandExportWorkspace extends Command {
    async execute(target: vscode.Uri, all: vscode.Uri[]) {
        await exportWorkspace(target, all);
    }
    constructor() {
        super('exportWorkspace');
    }
}
