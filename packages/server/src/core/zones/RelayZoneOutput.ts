import type { ChildToParent } from '@blight/protocol';
import type { Effect } from '../Effect';
import { Effects } from '../Effects';
import { zoneRoom } from '../Rooms';
import type { ServerState } from '../ServerState';
import type { HandleZoneReady } from './HandleZoneReady';

/**
 * Delivers what a zone process says : messages to its players, announcements to its chat room.
 * Its `ready` message makes the instance visible.
 */
export class RelayZoneOutput {
    constructor(
        private readonly state: ServerState,
        private readonly handleZoneReady: HandleZoneReady
    ) {}

    execute(zoneId: string, message: ChildToParent): Effect[] {
        switch (message.type) {
            case 'send':
                return [Effects.send(message.userId, message.message)];
            case 'broadcast': {
                const zone = this.state.runningZone(zoneId);
                return zone
                    ? [
                          {
                              type: 'client.sendMany',
                              userIds: zone.playerIds(),
                              message: message.message,
                          },
                      ]
                    : [];
            }
            case 'chat.post': {
                const zone = this.state.zones.get(zoneId);
                return [
                    {
                        type: 'chat.announce',
                        roomId: zoneRoom(zoneId),
                        author: zone?.name ?? `zone ${zoneId}`,
                        text: message.text,
                    },
                ];
            }
            case 'error':
                return [Effects.logError(`zone ${zoneId}: ${message.text}`)];
            case 'ready':
                return this.handleZoneReady.execute(zoneId);
        }
    }
}
