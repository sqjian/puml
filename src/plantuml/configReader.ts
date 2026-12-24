import * as vscode from 'vscode';
import { extensionName, localize } from './common';

export class ConfigurationError extends Error {}

export abstract class ConfigReader {
    read<T>(key: string, resource?: vscode.Uri): T {
        return vscode.workspace.getConfiguration(extensionName, resource ?? null).get<T>(key);
    }

    // VS Code supplies the manifest defaults. An explicit invalid value must not select a fallback.
    protected choice<T extends string>(key: string, choices: readonly T[], resource?: vscode.Uri): T {
        const value = this.read<T>(key, resource);
        if (choices.includes(value)) return value;
        throw new ConfigurationError(localize(19, extensionName + '.' + key, choices.map(v => JSON.stringify(v)).join(', ')));
    }

    protected positiveInteger(key: string, resource?: vscode.Uri): number {
        const value = this.read<number>(key, resource);
        if (Number.isInteger(value) && value > 0) return value;
        throw new ConfigurationError(localize(66, extensionName + '.' + key));
    }

    protected strings(key: string, resource?: vscode.Uri): string[] {
        const value = this.read<unknown>(key, resource);
        if (Array.isArray(value) && value.every(item => typeof item === 'string')) return value;
        throw new ConfigurationError(localize(65, extensionName + '.' + key));
    }

    protected text(key: string, resource: vscode.Uri): string {
        const value = this.read<unknown>(key, resource);
        if (typeof value === 'string') return value;
        throw new ConfigurationError(localize(67, extensionName + '.' + key));
    }
}
