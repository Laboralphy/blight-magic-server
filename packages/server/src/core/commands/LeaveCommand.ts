import type { Effect } from '../Effect';
import type { LeaveZone } from '../zones/LeaveZone';
import type { ICommand } from './ICommand';

export class LeaveCommand implements ICommand {
    readonly name = 'leave';
    readonly usage = '/leave';
    readonly description = 'go back to the entry zone';

    constructor(private readonly leaveZone: LeaveZone) {}

    execute(userId: string): Effect[] {
        return this.leaveZone.execute(userId);
    }
}
