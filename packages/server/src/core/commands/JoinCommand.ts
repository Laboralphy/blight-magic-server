import { DomainError } from '../DomainError';
import type { Effect } from '../Effect';
import { Effects } from '../Effects';
import type { JoinGame } from '../games/JoinGame';
import type { ServerState } from '../ServerState';
import type { ICommand } from './ICommand';

export class JoinCommand implements ICommand {
    readonly name = 'join';
    readonly usage = '/join {game_id}';
    readonly description = 'join a running game';

    constructor(
        private readonly state: ServerState,
        private readonly joinGame: JoinGame
    ) {}

    execute(userId: string, args: string[]): Effect[] {
        const [gameId] = args;
        if (!gameId) {
            throw DomainError.invalid(`Usage: ${this.usage}`);
        }
        const effects = this.joinGame.execute(userId, gameId);
        const game = this.state.games.get(gameId)!;
        return [...effects, Effects.info(userId, `You joined game ${game.id} "${game.name}".`)];
    }
}
