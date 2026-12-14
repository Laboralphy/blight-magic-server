import type { Effect } from '../Effect';
import type { ServerState } from '../ServerState';

/**
 * Called when a connection closes : removes the user from its game and from the chat
 */
export class LogoutUser {
    constructor(private readonly state: ServerState) {}

    execute(userId: string): Effect[] {
        const { state } = this;
        if (!state.users.has(userId)) {
            return [];
        }
        const effects = state.removePlayer(userId);
        state.users.delete(userId);
        return [...effects, { type: 'chat.unregister', userId }];
    }
}
