import type { ZoneDefinition } from './api/ZoneDefinition';

/**
 * Every zone type of the game, wired by hand. Imported by zone processes, to build their zone,
 * and by the main process, to know which zone types exist.
 */
export class ZoneRegistry {
    private readonly definitions = new Map<string, ZoneDefinition>();

    constructor(definitions: ZoneDefinition[]) {
        for (const definition of definitions) {
            if (this.definitions.has(definition.type)) {
                throw new Error(`zone type "${definition.type}" is registered twice`);
            }
            this.definitions.set(definition.type, definition);
        }
    }

    get(type: string): ZoneDefinition | undefined {
        return this.definitions.get(type);
    }

    types(): string[] {
        return [...this.definitions.keys()];
    }
}
