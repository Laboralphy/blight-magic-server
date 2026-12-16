import { DomainError } from '../DomainError';
import type { Effect } from '../Effect';
import type { ServerState } from '../ServerState';

/**
 * Sends a user back to the entry zone
 */
export class LeaveZone {
    constructor(private readonly state: ServerState) {}

    execute(userId: string): Effect[] {
        const { state } = this;
        const user = state.users.get(userId);
        if (!user) {
            throw DomainError.notFound('User', userId);
        }
        const entry = state.entryZone();
        if (!entry) {
            throw DomainError.invalid('The world is not available, try again later.');
        }
        if (state.zoneOf(userId) === entry) {
            throw DomainError.invalid(`You are already in ${entry.name}`);
        }
        return state.movePlayer(user, entry, 'left');
    }
}
