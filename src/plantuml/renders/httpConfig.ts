import { ConfigReader } from "../configReader";

class HttpConfig extends ConfigReader {
    constructor() {
        super('http');
    }
    proxy(): string {
        return this.read<string>('proxy');
    }
}

export const httpConfig = new HttpConfig();
