import type { Effect } from '../Effect';
import { Effects } from '../Effects';
import type { ServerState } from '../ServerState';

/**
 * The server is shutting down : no new instance, and none opened again when its process exits
 */
export class StopZones {
    constructor(private readonly state: ServerState) {}

    execute(): Effect[] {
        this.state.stopping = true;
        return [Effects.log('stopping the zones')];
    }
}
