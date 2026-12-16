import type { Effect } from '../Effect';
import type { ServerState } from '../ServerState';
import type { ZoneSettings } from '../ZoneSettings';

/**
 * Opens the entry zone : a persistent instance where players are placed by default.
 * Called at boot, and again when its process dies.
 */
export class OpenEntryZone {
    constructor(
        private readonly state: ServerState,
        private readonly settings: ZoneSettings
    ) {}

    execute(): Effect[] {
        const { state } = this;
        if (state.stopping || state.entryZone()) {
            return [];
        }
        const { type, name } = this.settings.entry;
        const zone = state.openZone(type, name, true);
        state.entryZoneId = zone.id;
        return [{ type: 'zone.spawn', zoneId: zone.id, zoneType: type, name }];
    }
}
