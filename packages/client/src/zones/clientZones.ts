import type { Component } from 'vue';
import type { IZoneStore } from './IZoneStore';

import { DotContract } from '@blight/zones/dot/protocol';
import DotCanvas from './dot/DotCanvas.vue';
import { useDotStore } from './dot/dotStore';

import { DotV2Contract } from '@blight/zones/dotv2/protocol';
import DotV2Canvas from './dotv2/DotV2Canvas.vue';
import { useDotV2Store } from './dotv2/dotv2Store';

import { ExplorationContract } from '@blight/zones/exploration/protocol';
import ExplorationCanvas from './exploration/ExplorationCanvas.vue';
import { useExplorationStore } from './exploration/explorationStore';

export interface ClientZone {
    readonly type: string;
    readonly view: Component;
    readonly useStore: () => IZoneStore;
}

export const clientZones: ClientZone[] = [
    { type: DotContract.type, view: DotCanvas, useStore: useDotStore },
    { type: DotV2Contract.type, view: DotV2Canvas, useStore: useDotV2Store },
    { type: ExplorationContract.type, view: ExplorationCanvas, useStore: useExplorationStore },
];
