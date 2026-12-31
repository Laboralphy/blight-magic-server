import { Actor } from '@laboralphy/raycaster386/simulation';
import { beforeEach, describe, expect, it } from 'vitest';
import { Level } from '../src/mechanics/Level';

/** cells of 64 units : the room spans 64..256 on both axes, with a one-cell wall at its east */
const ROOM = ['######', '#...#.', '#.S.#.', '#...#.', '######', '......'];

describe('Level', () => {
    let level: Level;
    let actor: Actor;

    beforeEach(() => {
        level = new Level(ROOM);
        actor = new Actor('a');
        actor.size = 16;
        actor.position.x = 160;
        actor.position.y = 160;
    });

    it('finds the spawn points, at the centre of their cell', () => {
        expect(level.spawnPoints).toEqual([{ x: 160, y: 160 }]);
    });

    it('moves freely on the floor', () => {
        level.move(actor, 10, -5);
        expect(actor.position).toMatchObject({ x: 170, y: 155 });
    });

    it('slides along a wall', () => {
        for (let i = 0; i < 15; ++i) {
            level.move(actor, 8, 3);
        }
        // stopped by the east wall, still moving south
        expect(actor.position).toMatchObject({ x: 239, y: 205 });
    });

    it('never jumps over a wall, however long the move', () => {
        level.move(actor, 130, 0);
        expect(actor.position).toMatchObject({ x: 239, y: 160 });
    });

    it('refuses a map that is not square, or without spawn point', () => {
        expect(() => new Level(['###', '#S#'])).toThrow('square');
        expect(() => new Level(['##', '##'])).toThrow('spawn');
    });
});
