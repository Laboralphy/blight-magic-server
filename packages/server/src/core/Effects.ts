import type { ServerMessage } from '@blight/protocol';
import type { Effect } from './Effect';

/**
 * Shorthands for the most common effects
 */
export class Effects {
    static send(userId: string, message: ServerMessage): Effect {
        return { type: 'client.send', userId, message };
    }

    static info(userId: string, text: string): Effect {
        return Effects.send(userId, { type: 'system.info', text });
    }

    static error(userId: string, text: string): Effect {
        return Effects.send(userId, { type: 'system.error', text });
    }

    static log(text: string): Effect {
        return { type: 'log.info', text };
    }

    static logError(text: string): Effect {
        return { type: 'log.error', text };
    }
}
