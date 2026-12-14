import type { Effect } from '../Effect';
import { Effects } from '../Effects';
import type { ServerState } from '../ServerState';
import type { ICommand } from './ICommand';

export class ListCommand implements ICommand {
    readonly name = 'list';
    readonly usage = '/list';
    readonly description = 'list running games';

    constructor(private readonly state: ServerState) {}

    execute(userId: string): Effect[] {
        const games = this.state.listGames();
        const text =
            games.length === 0
                ? 'No game running. Create one with /create {type} {name}'
                : [
                      'Games:',
                      ...games.map(
                          (g) => `  [${g.id}] ${g.name} (${g.type}) — ${g.players} player(s)`
                      ),
                  ].join('\n');
        return [Effects.info(userId, text)];
    }
}
