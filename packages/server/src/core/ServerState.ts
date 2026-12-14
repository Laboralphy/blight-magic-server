import type { ZoneSummary } from '@blight/protocol';
import type { Effect } from './Effect';
import { Effects } from './Effects';
import { zoneRoom } from './Rooms';
import type { User } from './User';
import { ZoneInstance } from './ZoneInstance';

/**
 * Everything the main process knows : users, zone instances, and who is where.
 * Mutable, but only the core changes it. It keeps its own invariants :
 *  - a player is in at most one zone instance (exactly one once placed, while the entry zone lives) ;
 *  - an instance closes when its last player leaves, unless it is persistent ;
 *  - only running instances can be listed or joined ; a player enters an instance once it runs.
 */
export class ServerState {
    /** sessionId → user */
    readonly users = new Map<string, User>();
    /** every instance whose process exists, starting and closing ones included */
    readonly zones = new Map<string, ZoneInstance>();
    /** where players are placed by default */
    entryZoneId: string | undefined;
    /** the server is shutting down : no new instance, nothing opened again */
    stopping = false;
    /** userId → its instance : O(1) on the event hot path */
    private readonly playerZones = new Map<string, ZoneInstance>();
    private lastZoneId = 0;

    findUserByName(name: string): User | undefined {
        const lowerName = name.toLowerCase();
        for (const user of this.users.values()) {
            if (user.name.toLowerCase() === lowerName) {
                return user;
            }
        }
        return undefined;
    }

    openZone(type: string, name: string, persistent: boolean): ZoneInstance {
        const zone = new ZoneInstance(String(++this.lastZoneId), type, name, persistent);
        this.zones.set(zone.id, zone);
        return zone;
    }

    runningZone(zoneId: string): ZoneInstance | undefined {
        const zone = this.zones.get(zoneId);
        return zone?.running ? zone : undefined;
    }

    entryZone(): ZoneInstance | undefined {
        return this.entryZoneId === undefined ? undefined : this.zones.get(this.entryZoneId);
    }

    listZones(): ZoneSummary[] {
        return [...this.zones.values()].filter((z) => z.running).map((z) => z.summary());
    }

    zoneOf(userId: string): ZoneInstance | undefined {
        return this.playerZones.get(userId);
    }

    /**
     * Put a user in an instance, out of its current one. It enters a running instance at once,
     * and waits in a starting one until it is ready.
     * @param reason told to the user about the instance it leaves
     */
    movePlayer(user: User, zone: ZoneInstance, reason: string): Effect[] {
        const effects = this.removePlayer(user.id, reason);
        zone.players.set(user.id, user.name);
        this.playerZones.set(user.id, zone);
        return zone.running ? [...effects, ...this.enter(zone, user.id)] : effects;
    }

    /**
     * A member of a running instance enters it : the zone process, the client and the chat learn it
     */
    enter(zone: ZoneInstance, userId: string): Effect[] {
        const name = zone.players.get(userId) ?? '';
        return [
            { type: 'zone.addPlayer', zoneId: zone.id, userId, name },
            Effects.send(userId, { type: 'zone.entered', zone: zone.summary() }),
            { type: 'chat.join', userId, roomId: zoneRoom(zone.id) },
        ];
    }

    /**
     * Take a user out of its instance, if any ; the instance closes if it was its last player
     * @param reason told to the user, if it had entered ; none when the user itself is gone
     */
    removePlayer(userId: string, reason?: string): Effect[] {
        const zone = this.playerZones.get(userId);
        if (!zone) {
            return [];
        }
        zone.players.delete(userId);
        this.playerZones.delete(userId);
        const effects: Effect[] = [];
        if (zone.running) {
            effects.push({ type: 'zone.removePlayer', zoneId: zone.id, userId });
            if (reason !== undefined) {
                effects.push(Effects.send(userId, { type: 'zone.left', zoneId: zone.id, reason }));
            }
        }
        return [...effects, ...this.closeIfEmpty(zone)];
    }

    closeIfEmpty(zone: ZoneInstance): Effect[] {
        if (zone.persistent || zone.status === 'closing' || zone.players.size > 0) {
            return [];
        }
        zone.status = 'closing';
        return [{ type: 'zone.shutdown', zoneId: zone.id }];
    }

    /**
     * The process of an instance is gone : forget the instance and its members' place
     */
    removeZone(zoneId: string): ZoneInstance | undefined {
        const zone = this.zones.get(zoneId);
        if (!zone) {
            return undefined;
        }
        this.zones.delete(zoneId);
        for (const userId of zone.players.keys()) {
            this.playerZones.delete(userId);
        }
        if (this.entryZoneId === zoneId) {
            this.entryZoneId = undefined;
        }
        return zone;
    }
}
