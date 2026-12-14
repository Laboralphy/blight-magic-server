import type { ZoneContract } from '@blight/protocol';
import type { IZone } from './IZone';
import type { ZoneApi } from './ZoneApi';

/**
 * A zone type : its contract, and how to build an instance of it
 */
export class ZoneDefinition<C extends ZoneContract = ZoneContract> {
    constructor(
        readonly contract: C,
        private readonly factory: (api: ZoneApi<C>) => IZone
    ) {}

    get type(): string {
        return this.contract.type;
    }

    create(api: ZoneApi<C>): IZone {
        return this.factory(api);
    }
}
