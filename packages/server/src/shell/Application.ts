import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { zoneRegistry, ZoneProcessLauncher, ZoneProcessManager } from '@blight/zones';
import { Core } from '../core/Core';
import { ClientConnection } from './ClientConnection';
import { ConnectionRegistry } from './ConnectionRegistry';
import { EffectRunner } from './EffectRunner';
import { KoaApp } from './KoaApp';
import { Logger } from './Logger';
import type { BootSettings } from './settings';
import { TxatChatService } from './TxatChatService';
import { WebSocketGateway } from './WebSocketGateway';
import { ZoneEventBridge } from './ZoneEventBridge';

/**
 * The main process : HTTP + WebSocket server, chat, and zone processes management.
 * Also the composition root : everything is wired here, by hand.
 */
export class Application {
    private readonly logger = new Logger();
    private readonly core: Core;
    private readonly zones: ZoneProcessManager;
    private readonly runner: EffectRunner;
    private readonly gateway: WebSocketGateway;
    private readonly httpServer: http.Server;

    constructor(private readonly settings: BootSettings) {
        const { logger } = this;
        const types = zoneRegistry.types();
        if (!types.includes(settings.entryZone.type)) {
            throw new Error(
                `entry zone type "${settings.entryZone.type}" is not registered (${types.join(', ')})`
            );
        }
        this.core = new Core({ types, entry: settings.entryZone, maxZones: settings.maxZones });
        this.zones = new ZoneProcessManager(new ZoneProcessLauncher(), {
            readyTimeoutMs: settings.zoneReadyTimeoutMs,
        });
        const clients = new ConnectionRegistry();
        const chat = new TxatChatService(clients);
        this.runner = new EffectRunner(clients, chat, this.zones, logger);

        new ZoneEventBridge(this.zones, this.core, this.runner, logger).start();
        this.gateway = new WebSocketGateway(
            clients,
            (sessionId) =>
                new ClientConnection(sessionId, this.core, this.runner, chat, clients, logger),
            logger
        );
        const koaApp = new KoaApp(this.core.state, settings.clientDist);
        this.httpServer = http.createServer(koaApp.callback());
        this.gateway.attach(this.httpServer);
    }

    async start(): Promise<AddressInfo> {
        const { httpServer, settings } = this;
        this.runner.run(this.core.openEntryZone.execute());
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
        this.runner.run(this.core.stopZones.execute());
        await this.gateway.close();
        await this.zones.shutdownAll();
        await new Promise<void>((resolve) => this.httpServer.close(() => resolve()));
    }
}
