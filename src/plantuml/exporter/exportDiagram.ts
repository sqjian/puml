import * as vscode from 'vscode';

import { RenderTask, } from '../renders/interfaces';
import { DiagramSource } from '../plantumlURL';
import { Diagram } from '../diagram/diagram';
import { localize } from '../common';
import { appliedRender } from './appliedRender'
import * as path from 'path';
import { config } from '../config';

/**
 * export a diagram to file or to Buffer.
 * @param diagram The diagram to export.
 * @param format format of export file.
 * @param savePath if savePath is given, it exports to a file, or, to Buffer.
 * @param bar display prcessing message in bar if it's given.
 * @returns ExportTask.
 */
export function exportDiagram(diagram: Diagram, format: string, savePath: string, bar: vscode.StatusBarItem): RenderTask {
    if (bar) {
        bar.show();
        bar.text = localize(7, diagram.name + "." + format.split(":")[0]);
    }
    const renderer = appliedRender(diagram.parentUri);
    const source = new DiagramSource(diagram);
    const renderTask = renderer.render(diagram, format, savePath, source);
    if (!savePath) {
        // when exporting to buffer include map to make links clickable
        const mapTask = renderer.getMapData(diagram, savePath, source);
        // https://github.com/qjebbs/vscode-plantuml/issues/579
        mapTask.promise = mapTask.promise.catch(() => []);
        return combine(renderTask, mapTask);
    }

    if (!config.export.mapFile(diagram.parentUri)) return renderTask;

    let bsName = path.basename(savePath);
    let ext = path.extname(savePath);
    let cmapx = path.join(
        path.dirname(savePath),
        bsName.substr(0, bsName.length - ext.length) + ".cmapx",
    );
    const mapTask = renderer.getMapData(diagram, cmapx, source);
    return combine(renderTask, mapTask);
}

function combine(taskA: RenderTask, taskB: RenderTask): RenderTask {
    const cancel = () => {
        taskA.cancel();
        taskB.cancel();
    };
    return {
        cancel,
        get processes() { return [...taskA.processes, ...taskB.processes]; },
        promise: Promise.all([taskA.promise, taskB.promise]).then(
            ([images, maps]) => images.concat(maps),
            error => { cancel(); throw error; }
        ),
    };
}
