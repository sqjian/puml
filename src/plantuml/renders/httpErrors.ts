export class HTTPError extends Error {
    constructor(message: string, readonly code: number) {
        super(message);
    }
}
