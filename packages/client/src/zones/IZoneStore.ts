/**
 * Function that are common to all zone stores
 */
export interface IZoneStore {
    eventReceived(zoneId: string, event: string, payload: unknown): void;
    reset(): void;
}
