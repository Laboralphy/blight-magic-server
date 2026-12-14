import { z } from 'zod';

/**
 * Messages sent by a browser client to the main process, over the WebSocket
 */
export const ClientMessageSchema = z.discriminatedUnion('type', [
    z.object({
        type: z.literal('auth.login'),
        name: z
            .string()
            .trim()
            .min(2)
            .max(20)
            .regex(/^[\w-]+$/, 'letters, digits, "_" and "-" only'),
    }),
    z.object({
        type: z.literal('chat.say'),
        text: z.string().trim().min(1).max(500),
    }),
    /** an event for the player's current zone ; its payload is checked by the zone's contract */
    z.object({
        type: z.literal('zone.event'),
        event: z.string().min(1).max(64),
        payload: z.unknown(),
    }),
]);
export type ClientMessage = z.infer<typeof ClientMessageSchema>;
export type ClientMessageOf<T extends ClientMessage['type']> = Extract<ClientMessage, { type: T }>;
