/**
 * Chat rooms : one per zone instance. A user is in the room of the zone it entered.
 */
export function zoneRoom(zoneId: string): string {
    return `zone:${zoneId}`;
}
