import { Diagram } from '../plantuml/diagram/diagram';
import { DiagramType } from '../plantuml/diagram/type';
import { MakeDiagramURL } from '../plantuml/urlMaker/urlMaker';
import { config } from '../plantuml/config';
import { localize } from '../plantuml/common';
import { canRender, webLink } from '../plantuml/access';

export function renderHtml(content: string, escape: (text: string) => string) {
    const source = (text: string) => '\n<pre><code>' + escape(text) + '</code></pre>';
    if (!canRender()) return source(content);
    // Building a URL expands local includes. Do this only for a usable server.
    if (!webLink(config.server(null))) return source('⚠️ ' + localize(53, null) + '\n\n' + content);

    const diagram = new Diagram(content);
    const format = diagram.type === DiagramType.Ditaa ? 'png' : 'svg';
    return MakeDiagramURL(diagram, format, null).urls
        .map(url => '\n<img alt="PlantUML" style="background-color:#FFF;" src="' + escape(url) + '">')
        .join('');
}
