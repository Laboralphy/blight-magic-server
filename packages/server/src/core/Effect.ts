import type { ServerMessage } from '@blight/protocol';

/**
 * An effect is an order returned by the core, sent to the shell
 * The shell has the responsibility to execute this order, via the EffectRunner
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
    // zone processes
    | { type: 'zone.spawn'; zoneId: string; zoneType: string; name: string }
    | { type: 'zone.addPlayer'; zoneId: string; userId: string; name: string }
    | { type: 'zone.removePlayer'; zoneId: string; userId: string }
    | { type: 'zone.event'; zoneId: string; userId: string; event: string; payload: unknown }
    | { type: 'zone.shutdown'; zoneId: string }
    // logs
    | { type: 'log.info'; text: string }
    | { type: 'log.error'; text: string };
