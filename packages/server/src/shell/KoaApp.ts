import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import Koa from 'koa';
import { Router } from '@koa/router';
import serve from 'koa-static';
import type { ServerState } from '../core/ServerState';

/**
 * HTTP side : a tiny JSON API, plus the built client in production
 * (in development, the Vite dev server serves the client and proxies /api and /ws here)
 */
export class KoaApp {
    private readonly app = new Koa();

    /**
     * @param clientDist directory of the built client, served statically if it exists
     */
    constructor(state: ServerState, clientDist: string) {
        const router = new Router({ prefix: '/api' });
        router.get('/health', (ctx) => {
            ctx.body = { status: 'ok' };
        });
        router.get('/zones', (ctx) => {
            ctx.body = state.listZones();
        });
        this.app.use(router.routes()).use(router.allowedMethods());
        if (fs.existsSync(clientDist)) {
            this.app.use(serve(clientDist));
        }
    }

    callback(): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
        return this.app.callback();
    }
}
