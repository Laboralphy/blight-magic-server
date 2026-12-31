import { ZoneDefinition } from '../api/ZoneDefinition';
import { ZoneRegistry } from '../ZoneRegistry';
import { DotZone } from './dot/DotZone';
import { DotContract } from './dot/protocol/protocol';
import { DotV2Zone } from './dotv2/DotV2Zone';
import { DotV2Contract } from './dotv2/protocol/protocol';
import { ExplorationZone } from './exploration/ExplorationZone';
import { ExplorationContract } from './exploration/protocol/protocol';

/**
 * Every zone type of the game, wired by hand.
 * Zone processes build their zone from it ; the main process learns from it which types exist.
 */
export const zoneRegistry = new ZoneRegistry([
    new ZoneDefinition(DotContract, (api) => new DotZone(api)),
    new ZoneDefinition(DotV2Contract, (api) => new DotV2Zone(api)),
    new ZoneDefinition(ExplorationContract, (api) => new ExplorationZone(api)),
]);
