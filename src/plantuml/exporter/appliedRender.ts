import * as vscode from 'vscode';
import { IRender } from '../renders/interfaces';
import { nativeRender } from '../renders/native';
import { localize } from '../common';
import { plantumlServer } from '../renders/plantumlServer';
import { config, RenderType } from '../config';

/**
 * get applied base exporter
 * @returns IBaseExporter of applied exporter
 */
export function appliedRender(uri: vscode.Uri): IRender {
    switch (config.render(uri)) {
        case RenderType.Native:
            return nativeRender;
        case RenderType.PlantUMLServer:
            return plantumlServer;
        default:
            throw new Error(localize(19, null));
    }
}
