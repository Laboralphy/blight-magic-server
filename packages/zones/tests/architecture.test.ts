import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * A zone's `protocol/` folder is bundled into the web client (`@blight/zones/<type>/protocol`) :
 * it must stay browser-safe. It may import zod, @blight/protocol, and its own files only.
 */
const ZONES = path.resolve(import.meta.dirname, '../src/zones');
const MECHANICS = path.resolve(import.meta.dirname, '../src/mechanics');

function protocolFiles(): string[] {
    return fs
        .readdirSync(ZONES, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => path.join(ZONES, entry.name, 'protocol'))
        .filter((dir) => fs.existsSync(dir))
        .flatMap((dir) =>
            fs
                .readdirSync(dir)
                .filter((name) => name.endsWith('.ts'))
                .map((name) => path.join(dir, name))
        );
}

function importsOf(file: string): string[] {
    const source = fs.readFileSync(file, 'utf8');
    const pattern =
        /(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s+['"]([^'"]+)['"]/gm;
    return [...source.matchAll(pattern)].map((m) => (m[1] ?? m[2] ?? m[3]) as string);
}

describe('zone protocols', () => {
    const files = protocolFiles();

    it('exist, one protocol.ts per zone that has a protocol folder', () => {
        expect(files.length).toBeGreaterThan(0);
        const dirs = new Set(files.map((file) => path.dirname(file)));
        for (const dir of dirs) {
            expect(fs.existsSync(path.join(dir, 'protocol.ts')), dir).toBe(true);
        }
    });

    it.each(files.map((f) => [path.relative(ZONES, f), f]))(
        '%s imports only zod, @blight/protocol and its own folder',
        (_, file) => {
            const dir = path.dirname(file);
            const violations = importsOf(file).filter((specifier) =>
                specifier.startsWith('.')
                    ? path.dirname(path.resolve(dir, specifier)) !== dir
                    : !/^(zod|@blight\/protocol)$/.test(specifier)
            );
            expect(violations).toEqual([]);
        }
    );
});

/**
 * A mechanic is reusable by any zone : it knows neither the zones, nor their api and contracts
 */
describe('mechanics', () => {
    const files = fs.readdirSync(MECHANICS).filter((name) => name.endsWith('.ts'));

    it.each(files)('%s imports only the raycaster and other mechanics', (name) => {
        const violations = importsOf(path.join(MECHANICS, name)).filter((specifier) =>
            specifier.startsWith('.')
                ? path.dirname(path.resolve(MECHANICS, specifier)) !== MECHANICS
                : !specifier.startsWith('@laboralphy/raycaster386')
        );
        expect(violations).toEqual([]);
    });
});
