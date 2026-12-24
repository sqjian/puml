import type { Uri } from 'vscode';
import { Diagram } from '../plantuml/diagram/diagram';
import { DiagramType } from '../plantuml/diagram/type';
import { makeDiagramUrl } from '../plantuml/urlMaker/urlMaker';
import { config } from '../plantuml/config';
import { ConfigurationError } from '../plantuml/configReader';
import { localize } from '../plantuml/common';
import { canRender, webLink } from '../plantuml/access';

export function renderHtml(content: string, escape: (text: string) => string, resource?: Uri) {
    const source = (text: string) => '\n<pre><code>' + escape(text) + '</code></pre>';
    if (!canRender(resource)) return source(content);
    // Building a URL expands local includes. Do this only for a usable server.
    if (!webLink(config.server.url(resource))) return source('⚠️ ' + localize(53) + '\n\n' + content);

    const diagram = new Diagram(content);
    diagram.parentUri = resource;
    const format = diagram.type === DiagramType.Ditaa ? 'png' : 'svg';
    try {
        return makeDiagramUrl(diagram, format, null).urls
            .map(url => '\n<img alt="PlantUML" style="background-color:#FFF;" src="' + escape(url) + '">')
            .join('');
    } catch (error) {
        if (!(error instanceof ConfigurationError)) throw error;
        return source('⚠️ ' + error.message + '\n\n' + content);
    }
}
