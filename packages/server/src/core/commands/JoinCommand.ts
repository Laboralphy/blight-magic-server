import { DomainError } from '../DomainError';
import type { Effect } from '../Effect';
import type { JoinZone } from '../zones/JoinZone';
import type { ICommand } from './ICommand';

export class JoinCommand implements ICommand {
    readonly name = 'join';
    readonly usage = '/join {zone_id}';
    readonly description = 'enter a running zone instance';

    constructor(private readonly joinZone: JoinZone) {}

    execute(userId: string, args: string[]): Effect[] {
        const [zoneId] = args;
        if (!zoneId) {
            throw DomainError.invalid(`Usage: ${this.usage}`);
        }
        return this.joinZone.execute(userId, zoneId);
    }
}
