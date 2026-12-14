import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { GameProcessLauncher, GameProcessManager } from '@blight/games';
import { Core } from '../core/Core';
import { ClientConnection } from './ClientConnection';
import { ConnectionRegistry } from './ConnectionRegistry';
import { EffectRunner } from './EffectRunner';
import { GameEventBridge } from './GameEventBridge';
import { KoaApp } from './KoaApp';
import { Logger } from './Logger';
import type { BootSettings } from './settings';
import { TxatChatService } from './TxatChatService';
import { WebSocketGateway } from './WebSocketGateway';

/**
 * The main process : HTTP + WebSocket server, chat, and game child processes management.
 * Also the composition root : everything is wired here, by hand.
 */
export class Application {
    private readonly logger = new Logger();
    private readonly core: Core;
    private readonly games: GameProcessManager;
    private readonly gateway: WebSocketGateway;
    private readonly httpServer: http.Server;

    constructor(private readonly settings: BootSettings) {
        const { logger } = this;
        this.core = new Core({ maxGames: settings.maxGames });
        this.games = new GameProcessManager(new GameProcessLauncher(), {
            readyTimeoutMs: settings.gameReadyTimeoutMs,
        });
        const clients = new ConnectionRegistry();
        const chat = new TxatChatService(clients);
        const runner = new EffectRunner(clients, chat, this.games, logger);

        new GameEventBridge(this.games, this.core, runner, logger).start();
        this.gateway = new WebSocketGateway(
            clients,
            (sessionId) =>
                new ClientConnection(sessionId, this.core, runner, chat, clients, logger),
            logger
        );
        const koaApp = new KoaApp(this.core.state, settings.clientDist);
        this.httpServer = http.createServer(koaApp.callback());
        this.gateway.attach(this.httpServer);
    }

    async start(): Promise<AddressInfo> {
        const { httpServer, settings } = this;
        await new Promise<void>((resolve, reject) => {
            httpServer.once('error', reject);
            httpServer.listen(settings.port, settings.host, () => resolve());
        });
        const address = httpServer.address() as AddressInfo;
        this.logger.info(
            `main process ${process.pid} listening on ${address.address}:${address.port}`
        );
        return address;
    }

    async stop(): Promise<void> {
        await this.gateway.close();
        await this.games.shutdownAll();
        await new Promise<void>((resolve) => this.httpServer.close(() => resolve()));
    }
}
