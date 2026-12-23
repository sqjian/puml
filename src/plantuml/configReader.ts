import * as vscode from 'vscode';

export abstract class ConfigReader {
    constructor(private readonly section: string) { }

    read<T>(key: string, resource?: vscode.Uri): T {
        return vscode.workspace.getConfiguration(this.section, resource).get<T>(key);
    }
}
