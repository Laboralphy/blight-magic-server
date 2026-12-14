import { DomainError } from '../DomainError';
import type { Effect } from '../Effect';
import { Effects } from '../Effects';
import { LOBBY_ROOM } from '../Rooms';
import type { ServerState } from '../ServerState';
import type { User } from '../User';

/**
 * Identifies a connection by a name (no password for the POC) and puts the user in the lobby
 */
export class LoginUser {
    constructor(private readonly state: ServerState) {}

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
            { type: 'chat.join', userId: user.id, roomId: LOBBY_ROOM },
            Effects.log(`${name} logged in`),
        ];
    }
}
