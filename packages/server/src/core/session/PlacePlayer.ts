import { DomainError } from '../DomainError';
import type { Effect } from '../Effect';
import { Effects } from '../Effects';
import type { ServerState } from '../ServerState';

/**
 * Decides where a connecting player goes. This is where its persisted data (last zone…) will be
 * read ; until persistence exists, every player starts in the entry zone.
 */
export class PlacePlayer {
    constructor(private readonly state: ServerState) {}

    execute(userId: string): Effect[] {
        const { state } = this;
        const user = state.users.get(userId);
        if (!user) {
            throw DomainError.notFound('User', userId);
        }
        const entry = state.entryZone();
        if (!entry) {
            return [Effects.error(userId, 'The world is not available, try again later.')];
        }
        return state.movePlayer(user, entry, 'placed');
    }
}
