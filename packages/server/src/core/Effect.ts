import type { Direction, ServerMessage } from '@blight/protocol';

/**
 * Something the core wants done in the outside world. The core only describes it ;
 * the shell's EffectRunner performs it, in order.
 */
export type Effect =
    // clients
    | { type: 'client.send'; userId: string; message: ServerMessage }
    | { type: 'client.sendMany'; userIds: string[]; message: ServerMessage }
    // chat (txat, in the shell)
    | { type: 'chat.register'; userId: string; name: string }
    | { type: 'chat.unregister'; userId: string }
    | { type: 'chat.join'; userId: string; roomId: string }
    | { type: 'chat.announce'; roomId: string; author: string; text: string }
    | { type: 'chat.closeRoom'; roomId: string }
    // game child processes
    | { type: 'game.spawn'; gameId: string; gameType: string; name: string }
    | { type: 'game.addPlayer'; gameId: string; userId: string; name: string }
    | { type: 'game.removePlayer'; gameId: string; userId: string }
    | { type: 'game.input'; gameId: string; userId: string; seq: number; dir: Direction }
    | { type: 'game.shutdown'; gameId: string }
    // logs
    | { type: 'log.info'; text: string }
    | { type: 'log.error'; text: string };
