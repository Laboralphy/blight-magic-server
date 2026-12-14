import type { Effect } from '../Effect';
import { Effects } from '../Effects';
import type { ServerState } from '../ServerState';
import type { ICommand } from './ICommand';

export class ListCommand implements ICommand {
    readonly name = 'list';
    readonly usage = '/list';
    readonly description = 'list running zone instances';

    constructor(private readonly state: ServerState) {}

    execute(userId: string): Effect[] {
        const zones = this.state.listZones();
        const text =
            zones.length === 0
                ? 'No zone running.'
                : [
                      'Zones:',
                      ...zones.map(
                          (z) => `  [${z.id}] ${z.name} (${z.type}) — ${z.players} player(s)`
                      ),
                  ].join('\n');
        return [Effects.info(userId, text)];
    }
}
