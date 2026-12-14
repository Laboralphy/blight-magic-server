import { DomainError } from '../DomainError';
import type { Effect } from '../Effect';
import { Effects } from '../Effects';
import type { CreateZone } from '../zones/CreateZone';
import type { ICommand } from './ICommand';

export class CreateCommand implements ICommand {
    readonly name = 'create';
    readonly usage = '/create {type} {name}';
    readonly description = 'open a new zone instance and enter it';

    constructor(private readonly createZone: CreateZone) {}

    execute(userId: string, args: string[]): Effect[] {
        const [type, ...nameParts] = args;
        if (!type || nameParts.length === 0) {
            throw DomainError.invalid(`Usage: ${this.usage}`);
        }
        const name = nameParts.join(' ');
        return [
            Effects.info(userId, `Starting zone "${name}"…`),
            ...this.createZone.execute(userId, type, name),
        ];
    }
}
