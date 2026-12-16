import type { Effect } from '../Effect';
import type { ServerState } from '../ServerState';

const NOTHING: Effect[] = [];

/**
 * Forwards a client event to the process of the player's zone instance, which validates it against
 * its contract. Hot path : one map lookup.
 */
export class RelayZoneEvent {
    constructor(private readonly state: ServerState) {}

    execute(userId: string, event: string, payload: unknown): Effect[] {
        const zone = this.state.zoneOf(userId);
        if (!zone?.running) {
            return NOTHING;
        }
        return [{ type: 'zone.event', zoneId: zone.id, userId, event, payload }];
    }
}
