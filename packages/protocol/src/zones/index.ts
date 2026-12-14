/**
 * Every zone contract of the game, in folders that mirror the zones, bundled here statically
 */
import type { ZoneContract } from './ZoneContract';
import { DotContract } from './dot/DotContract';

export * from './ZoneContract';
export * from './ZoneSummary';
export * from './dot/Direction';
export * from './dot/DotState';
export * from './dot/DotContract';

/** zone contracts by zone type */
export const ZONE_CONTRACTS = {
    [DotContract.type]: DotContract,
} as const satisfies Record<string, ZoneContract>;
