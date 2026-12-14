import { z } from 'zod';
import { ZoneSummarySchema } from '../zones/ZoneSummary';

/**
 * Messages sent by the main process to a browser client, over the WebSocket.
 * Zone processes produce some of them (zone.event) ; main only relays those.
 */
export const ServerMessageSchema = z.discriminatedUnion('type', [
    z.object({
        type: z.literal('auth.welcome'),
        userId: z.string(),
        name: z.string(),
    }),
    z.object({
        type: z.literal('auth.error'),
        reason: z.string(),
    }),
    z.object({
        type: z.literal('chat.message'),
        channel: z.string(),
        from: z.object({ id: z.string(), name: z.string(), color: z.string() }),
        text: z.string(),
        ts: z.number(),
    }),
    z.object({
        type: z.literal('chat.channel'),
        channel: z.string(),
    }),
    z.object({
        type: z.literal('chat.presence'),
        channel: z.string(),
        name: z.string(),
        event: z.enum(['joined', 'left']),
    }),
    z.object({
        type: z.literal('system.info'),
        text: z.string(),
    }),
    z.object({
        type: z.literal('system.error'),
        text: z.string(),
    }),
    /** the player is now in this zone instance : show the view of its type */
    z.object({
        type: z.literal('zone.entered'),
        zone: ZoneSummarySchema,
    }),
    z.object({
        type: z.literal('zone.left'),
        zoneId: z.string(),
        reason: z.string(),
    }),
    /** an event of the player's current zone, as declared by its contract */
    z.object({
        type: z.literal('zone.event'),
        event: z.string(),
        payload: z.unknown(),
    }),
]);
export type ServerMessage = z.infer<typeof ServerMessageSchema>;
export type ServerMessageOf<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;
