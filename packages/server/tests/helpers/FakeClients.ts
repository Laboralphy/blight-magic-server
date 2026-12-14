import type { ServerMessage } from '@blight/protocol';
import type { ConnectionRegistry } from '../../src/shell/ConnectionRegistry';

/**
 * Records what would be pushed to clients
 */
export class FakeClients implements Pick<ConnectionRegistry, 'send' | 'sendMany'> {
    readonly messages: { userId: string; message: ServerMessage }[] = [];

    send(userId: string, message: ServerMessage): void {
        this.messages.push({ userId, message });
    }

    sendMany(userIds: Iterable<string>, message: ServerMessage): void {
        for (const userId of userIds) {
            this.send(userId, message);
        }
    }

    to(userId: string): ServerMessage[] {
        return this.messages.filter((m) => m.userId === userId).map((m) => m.message);
    }
}
