import * as vscode from 'vscode';
import { IRender } from '../renders/interfaces';
import { nativeRender } from '../renders/native';
import { plantumlServer } from '../renders/plantumlServer';
import { config } from '../config';

export function appliedRender(uri: vscode.Uri): IRender {
    return config.render(uri) === 'native' ? nativeRender : plantumlServer;
}
