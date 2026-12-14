import type { Effect } from '../Effect';
import { Effects } from '../Effects';
import type { LeaveGame } from '../games/LeaveGame';
import type { ICommand } from './ICommand';

export class LeaveCommand implements ICommand {
    readonly name = 'leave';
    readonly usage = '/leave';
    readonly description = 'leave the current game and go back to the lobby';

    constructor(private readonly leaveGame: LeaveGame) {}

    execute(userId: string): Effect[] {
        return [...this.leaveGame.execute(userId), Effects.info(userId, 'Back to the lobby.')];
    }
}
