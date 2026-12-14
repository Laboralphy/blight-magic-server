import type { ServerMessage } from '../client/ServerMessages';

/**
 * IPC messages sent by a zone process to the main process.
 * Children are trusted (spawned by main), so these are typed but not validated at runtime :
 * zone events flow at tick rate and must stay cheap to relay.
 */
export type ChildToParent =
    | { type: 'ready' }
    /** deliver a message to one player of this zone instance */
    | { type: 'send'; userId: string; message: ServerMessage }
    /** deliver a message to every player of this zone instance */
    | { type: 'broadcast'; message: ServerMessage }
    /** post a message on this zone instance's chat room, on behalf of the zone */
    | { type: 'chat.post'; text: string }
    | { type: 'error'; text: string };
