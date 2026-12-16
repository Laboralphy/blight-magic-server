import { DomainError } from '../DomainError';
import type { Effect } from '../Effect';
import type { ServerState } from '../ServerState';
import type { ZoneSettings } from '../ZoneSettings';

/**
 * Opens a new instance of a zone type, and moves its creator into it : the creator waits there
 * until the instance is ready. Its previous instance closes if it becomes empty, so a user cannot
 * pile up instances ; the total is capped by `maxZones`.
 */
export class CreateZone {
    constructor(
        private readonly state: ServerState,
        private readonly settings: ZoneSettings
    ) {}

    execute(userId: string, type: string, name: string): Effect[] {
        const { state, settings } = this;
        const user = state.users.get(userId);
        if (!user) {
            throw DomainError.notFound('User', userId);
        }
        if (state.stopping) {
            throw DomainError.invalid('The server is shutting down');
        }
        if (!settings.types.includes(type)) {
            throw DomainError.invalid(
                `Unknown zone type "${type}". Zone types: ${settings.types.join(', ')}`
            );
        }
        // starting and closing instances count too : they still hold a process
        if (state.zones.size >= settings.maxZones) {
            throw DomainError.invalid(
                `The server already hosts ${settings.maxZones} zones. Join one with /list and /join`
            );
        }
        const zone = state.openZone(type, name, false);
        return [
            { type: 'zone.spawn', zoneId: zone.id, zoneType: type, name },
            ...state.movePlayer(user, zone, `moved to the new zone ${zone.id}`),
        ];
    }
}
