import type { Effect } from '../Effect';
import { Effects } from '../Effects';
import type { ServerState } from '../ServerState';

/**
 * A zone process said it is ready : the instance becomes visible, and its waiting members enter it.
 * If they all left in the meantime, it closes right away (unless persistent).
 */
export class HandleZoneReady {
    constructor(private readonly state: ServerState) {}

    execute(zoneId: string): Effect[] {
        const { state } = this;
        const zone = state.zones.get(zoneId);
        if (zone?.status !== 'starting') {
            return [];
        }
        zone.status = 'running';
        const effects: Effect[] = [
            Effects.log(`zone ${zone.id} "${zone.name}" (${zone.type}) started`),
        ];
        for (const userId of zone.players.keys()) {
            effects.push(...state.enter(zone, userId));
        }
        return [...effects, ...state.closeIfEmpty(zone)];
    }
}
