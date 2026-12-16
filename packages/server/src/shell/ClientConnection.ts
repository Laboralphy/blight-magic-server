import { type ClientMessage, ClientMessageSchema, type ServerMessage } from '@blight/protocol';
import { z } from 'zod';
import type { Core } from '../core/Core';
import { DomainError } from '../core/DomainError';
import type { ConnectionRegistry } from './ConnectionRegistry';
import type { EffectRunner } from './EffectRunner';
import type { Logger } from './Logger';
import type { TxatChatService } from './TxatChatService';

/**
 * One WebSocket connection : validates client messages, hands them to the core, runs the effects.
 * Maps DomainError to `auth.error` (while logging in) or `system.error`.
 */
export class ClientConnection {
    constructor(
        private readonly sessionId: string,
        private readonly core: Core,
        private readonly runner: EffectRunner,
        private readonly chat: TxatChatService,
        private readonly clients: ConnectionRegistry,
        private readonly logger: Logger
    ) {}

    handleMessage(raw: string): void {
        let data: unknown;
        try {
            data = JSON.parse(raw);
        } catch {
            this.error('Malformed message');
            return;
        }
        const parsed = ClientMessageSchema.safeParse(data);
        if (!parsed.success) {
            const reason = z.prettifyError(parsed.error);
            if ((data as { type?: unknown } | null)?.type === 'auth.login') {
                this.send({ type: 'auth.error', reason });
            } else {
                this.error(`Invalid message: ${reason}`);
            }
            return;
        }
        try {
            this.dispatch(parsed.data);
        } catch (e) {
            this.report(e);
        }
    }

    handleClose(): void {
        this.runner.run(this.core.logoutUser.execute(this.sessionId));
    }

    /**
     * This function is called when a client sends basic communication messages
     */
    private dispatch(message: ClientMessage): void {
        const { sessionId, core, runner } = this;
        if (!core.isLoggedIn(sessionId)) {
            if (message.type !== 'auth.login') {
                throw new DomainError('UNAUTHORIZED', 'Please log in first');
            }
            this.login(message.name);
            return;
        }
        switch (message.type) {
            case 'auth.login':
                // refused by the core : already logged in
                runner.run(core.loginUser.execute(sessionId, message.name, Date.now()));
                break;
            case 'chat.say':
                if (message.text.startsWith('/')) {
                    runner.run(core.commandInterpreter.execute(sessionId, message.text));
                } else {
                    this.chat.post(sessionId, message.text);
                }
                break;
            case 'zone.event':
                runner.run(core.relayZoneEvent.execute(sessionId, message.event, message.payload));
                break;
        }
    }

    private login(name: string): void {
        let effects;
        try {
            effects = this.core.loginUser.execute(this.sessionId, name, Date.now());
        } catch (e) {
            if (e instanceof DomainError) {
                this.send({ type: 'auth.error', reason: e.message });
                return;
            }
            throw e;
        }
        this.runner.run(effects);
    }

    private report(e: unknown): void {
        if (e instanceof DomainError) {
            this.error(e.message);
        } else {
            this.logger.error(`session ${this.sessionId}`, e);
            this.error('Internal server error');
        }
    }

    private send(message: ServerMessage): void {
        this.clients.send(this.sessionId, message);
    }

    private error(text: string): void {
        this.send({ type: 'system.error', text });
    }
}
