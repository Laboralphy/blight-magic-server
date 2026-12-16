import { ZoneDefinition } from '../api/ZoneDefinition';
import { ZoneRegistry } from '../ZoneRegistry';
import { DotZone } from './dot/DotZone';
import { DotContract } from './dot/protocol/protocol';

/**
 * Every zone type of the game, wired by hand.
 * Zone processes build their zone from it ; the main process learns from it which types exist.
 */
export const zoneRegistry = new ZoneRegistry([
    new ZoneDefinition(DotContract, (api) => new DotZone(api)),
]);
