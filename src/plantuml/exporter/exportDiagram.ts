import { IRender, RenderTask } from '../renders/interfaces';
import { DiagramSource } from '../plantumlURL';
import { Diagram } from '../diagram/diagram';
import { appliedRender } from './appliedRender';

export function exportDiagram(diagram: Diagram, format: string, savePath = '',
    renderer: IRender = appliedRender(diagram.parentUri), mapFile?: string): RenderTask {
    const source = new DiagramSource(diagram);
    const renderTask = renderer.render(diagram, format, savePath, source);
    if (!savePath) {
        // when exporting to buffer include map to make links clickable
        const mapTask = renderer.getMapData(diagram, savePath, source);
        // Keep the preview usable when the server cannot generate an image map.
        mapTask.promise = mapTask.promise.catch(() => []);
        return combine(renderTask, mapTask);
    }

    if (!mapFile) return renderTask;
    return combine(renderTask, renderer.getMapData(diagram, mapFile, source));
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
