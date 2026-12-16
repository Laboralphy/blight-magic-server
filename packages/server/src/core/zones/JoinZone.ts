import { DomainError } from '../DomainError';
import type { Effect } from '../Effect';
import type { ServerState } from '../ServerState';

/**
 * Moves a user to a running zone instance, out of its current one
 */
export class JoinZone {
    constructor(private readonly state: ServerState) {}

    execute(userId: string, zoneId: string): Effect[] {
        const { state } = this;
        const user = state.users.get(userId);
        if (!user) {
            throw DomainError.notFound('User', userId);
        }
        const zone = state.runningZone(zoneId);
        if (!zone) {
            throw DomainError.notFound('Zone', zoneId);
        }
        if (state.zoneOf(userId) === zone) {
            throw DomainError.invalid(`You are already in zone ${zoneId}`);
        }
        return state.movePlayer(user, zone, 'joined another zone');
    }
}
