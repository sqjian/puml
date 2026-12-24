import { requireRenderAccess } from '../access';
import * as http from 'http';
import * as https from 'https';
import * as fs from 'fs';
import { localize } from '../common';
import { DiagramSource } from '../plantumlURL';
import { Diagram, diagramStartReg } from '../diagram/diagram';
import { RenderError } from './interfaces';
import { HTTPErrorType, HTTPError } from './httpErrors';

export async function httpWrapper(method: 'POST' | 'GET', server: string, source: DiagramSource, format: string,
    index: number, savePath: string, signal: AbortSignal): Promise<Buffer> {
    const { diagram } = source;
    requireRenderAccess(diagram.parentUri);
    // om80 avoids the pagination bug in PlantUML Server POST requests.
    const url = new URL(method === 'GET' ? source.url(server, format, index)
        : [server, format, index, 'om80'].join('/'));
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error(localize(53));
    const transport = url.protocol === 'http:' ? http : https;
    const input = method === 'POST' ? source.content : undefined;
    const body = await new Promise<Buffer>((resolve, reject) => {
        const request = transport.request(url, {
            method, signal, headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        }, response => {
            const chunks: Buffer[] = [];
            response.on('data', chunk => chunks.push(chunk));
            response.once('error', reject);
            response.once('end', () => {
                const data = Buffer.concat(chunks);
                const headers = response.headers;
                if (response.statusCode === 200) {
                    if (!data.length && format !== 'map') reject(new Error(localize(54, format)));
                    else resolve(data);
                } else if (headers['x-plantuml-diagram-error']) {
                    const error = parsePlantumlError(String(headers['x-plantuml-diagram-error']),
                        Number(headers['x-plantuml-diagram-error-line']),
                        String(headers['x-plantuml-diagram-description'] || ''), diagram);
                    reject(<RenderError>{ error, out: data });
                } else {
                    const error = new Error(response.statusCode + ' ' + response.statusMessage + '\n' +
                        method + ' ' + url.origin + '/' + format + '/' + index);
                    reject(new HTTPError(error, HTTPErrorType.ResponeError, response.statusCode));
                }
            });
        });
        const timeout = setTimeout(() => request.destroy(new Error('PlantUML request timed out')), 30000);
        request.once('close', () => clearTimeout(timeout));
        request.once('error', reject);
        request.end(input);
    });
    if (!savePath || !body.length) return body;
    if (signal.aborted) throw new Error('Cancelled');
    await fs.promises.writeFile(savePath, body);
    return Buffer.from(savePath);
}

function parsePlantumlError(error: string, line: number, description: string, diagram: Diagram): string {
    if (diagramStartReg.test(diagram.lines[0])) line += 1;
    let fileLine = line;
    let blankLineCount = 0;
    for (let i = 1; i < diagram.lines.length; i++) {
        if (diagram.lines[i].trim()) break;
        blankLineCount++;
    }
    fileLine += blankLineCount;
    let lineContent = diagram.lines[fileLine - 1];
    fileLine += diagram.start?.line ?? 0;
    return `${error} (@ Diagram Line ${line}, File Line ${fileLine})\n"${lineContent}"\n${description}\n`;
}
