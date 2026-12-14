export type ZoneSettings = {
    /** zone types the game knows (from the zone registry) */
    types: string[];
    /** where players are placed by default : a persistent zone instance, opened at boot */
    entry: { type: string; name: string };
    /** how many zone processes may exist at once : entry, starting and closing ones included */
    maxZones: number;
};
