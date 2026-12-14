import { DomainError } from '../DomainError';
import type { Effect } from '../Effect';
import { Effects } from '../Effects';
import type { CreateGame } from '../games/CreateGame';
import type { ICommand } from './ICommand';

export class CreateCommand implements ICommand {
    readonly name = 'create';
    readonly usage = '/create {type} {name}';
    readonly description = 'start a new game process and join it';

    constructor(private readonly createGame: CreateGame) {}

    execute(userId: string, args: string[]): Effect[] {
        const [type, ...nameParts] = args;
        if (!type || nameParts.length === 0) {
            throw DomainError.invalid(`Usage: ${this.usage}`);
        }
        const name = nameParts.join(' ');
        // "created" is said by HandleGameReady, once the process is up
        return [
            Effects.info(userId, `Starting game "${name}"…`),
            ...this.createGame.execute(userId, type, name),
        ];
    }
}
