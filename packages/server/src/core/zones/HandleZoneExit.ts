import type { Effect } from '../Effect';
import { Effects } from '../Effects';
import { zoneRoom } from '../Rooms';
import type { ServerState } from '../ServerState';
import type { OpenEntryZone } from './OpenEntryZone';

/**
 * A zone process is gone (shut down, crashed, or never ready) : the instance is forgotten, and its
 * members are sent to the entry zone. A dead entry zone is opened again, unless it never started
 * (no restart loop) : its members then wait for the world to come back.
 */
export class HandleZoneExit {
    constructor(
        private readonly state: ServerState,
        private readonly openEntryZone: OpenEntryZone
    ) {}

    execute(zoneId: string, code: number | null): Effect[] {
        const { state } = this;
        const zone = state.removeZone(zoneId);
        const effects: Effect[] = [Effects.log(`zone ${zoneId} exited (code ${code})`)];
        if (!zone) {
            return effects;
        }
        if (!state.stopping) {
            const neverStarted = zone.status === 'starting';
            if (zone.persistent) {
                effects.push(
                    ...(neverStarted
                        ? [Effects.logError(`entry zone ${zoneId} could not be started`)]
                        : this.openEntryZone.execute())
                );
            }
            const reason = neverStarted
                ? 'the zone could not be started'
                : code === 0
                  ? 'the zone was closed'
                  : 'the zone process crashed';
            const entry = state.entryZone();
            for (const userId of zone.players.keys()) {
                const user = state.users.get(userId);
                if (!user) {
                    continue;
                }
                if (!neverStarted) {
                    effects.push(Effects.send(userId, { type: 'zone.left', zoneId, reason }));
                }
                if (neverStarted || code !== 0) {
                    effects.push(Effects.error(userId, `Zone ${zoneId}: ${reason}.`));
                }
                effects.push(
                    ...(entry
                        ? state.movePlayer(user, entry, reason)
                        : [Effects.error(userId, 'The world is not available, try again later.')])
                );
            }
        }
        effects.push({ type: 'chat.closeRoom', roomId: zoneRoom(zoneId) });
        return effects;
    }
}
