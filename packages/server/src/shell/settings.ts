import path from 'node:path';

export type BootSettings = {
    port: number;
    host: string;
    clientDist: string;
    /** how long a zone process may take to announce it is ready */
    zoneReadyTimeoutMs: number;
    /** how many zone processes may exist at once */
    maxZones: number;
    /** the persistent zone instance players are placed in by default */
    entryZone: { type: string; name: string };
};

/** Reads the environment once, at boot. Nothing below this file sees `process.env`. */
export function readSettings(env: NodeJS.ProcessEnv = process.env): BootSettings {
    return {
        port: Number.parseInt(env.PORT ?? '3000', 10),
        host: env.HOST ?? '0.0.0.0',
        clientDist: path.resolve(
            env.CLIENT_DIST ?? path.join(import.meta.dirname, '../../../client/dist')
        ),
        zoneReadyTimeoutMs: Number.parseInt(env.ZONE_READY_TIMEOUT_MS ?? '10000', 10),
        maxZones: Number.parseInt(env.MAX_ZONES ?? '16', 10),
        entryZone: { type: env.ENTRY_ZONE_TYPE ?? 'dot', name: env.ENTRY_ZONE_NAME ?? 'plaza' },
    };
}
