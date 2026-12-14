import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import { type WebSocket, WebSocketServer } from 'ws';
import type { ClientConnection } from './ClientConnection';
import type { ConnectionRegistry } from './ConnectionRegistry';
import type { Logger } from './Logger';

/**
 * The single WebSocket entry point of the server : every client connects here,
 * including clients playing in a game child process (gateway relay model).
 */
export class WebSocketGateway {
    /**
     * Largest client message accepted ; beyond it, ws closes the connection with code 1009.
     * The biggest legitimate message is a 500-character chat line.
     */
    private static readonly MAX_PAYLOAD = 64 * 1024;
    private server: WebSocketServer | undefined;

    constructor(
        private readonly clients: ConnectionRegistry,
        private readonly createConnection: (sessionId: string) => ClientConnection,
        private readonly logger: Logger
    ) {}

    attach(httpServer: Server, path = '/ws'): void {
        this.server = new WebSocketServer({
            server: httpServer,
            path,
            maxPayload: WebSocketGateway.MAX_PAYLOAD,
        });
        this.server.on('connection', (socket) => this.onConnection(socket));
    }

    async close(): Promise<void> {
        const server = this.server;
        if (!server) {
            return;
        }
        for (const client of server.clients) {
            client.terminate();
        }
        await new Promise<void>((resolve) => server.close(() => resolve()));
    }

    /**
     * Handling is synchronous, so the messages of a connection are processed in order
     */
    private onConnection(socket: WebSocket): void {
        const { clients, logger } = this;
        const sessionId = randomUUID();
        const connection = this.createConnection(sessionId);
        clients.bind(sessionId, socket);

        socket.on('message', (data) => connection.handleMessage(String(data)));
        socket.on('error', (e) => logger.error(`socket ${sessionId}`, e));
        socket.on('close', () => {
            try {
                connection.handleClose();
            } catch (e) {
                logger.error(`closing session ${sessionId}`, e);
            } finally {
                clients.unbind(sessionId);
            }
        });
    }
}
