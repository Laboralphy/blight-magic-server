import { DomainError } from '../DomainError';
import type { Effect } from '../Effect';
import { Effects } from '../Effects';
import type { ServerState } from '../ServerState';
import type { User } from '../User';
import type { PlacePlayer } from './PlacePlayer';

/**
 * Identifies a connection by a name (no password for the POC), then places the player in a zone
 */
export class LoginUser {
    constructor(
        private readonly state: ServerState,
        private readonly placePlayer: PlacePlayer
    ) {}

    execute(sessionId: string, name: string, now: number): Effect[] {
        const { state } = this;
        if (state.users.has(sessionId)) {
            throw DomainError.invalid('Already logged in');
        }
        if (state.findUserByName(name)) {
            throw DomainError.alreadyExists('User name', name);
        }
        const user: User = { id: sessionId, name, tsConnected: now };
        state.users.set(user.id, user);
        return [
            Effects.send(user.id, { type: 'auth.welcome', userId: user.id, name: user.name }),
            { type: 'chat.register', userId: user.id, name: user.name },
            Effects.log(`${name} logged in`),
            ...this.placePlayer.execute(user.id),
        ];
    }
}
