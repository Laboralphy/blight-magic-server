import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The client may take from @blight/zones only the zone protocols (`@blight/zones/<type>/protocol`) :
 * the rest of the package runs zone processes, with Node modules a browser cannot load.
 */
const SRC = path.resolve(import.meta.dirname, '../src');

function sourceFiles(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        return entry.isDirectory() ? sourceFiles(full) : /\.(ts|vue)$/.test(full) ? [full] : [];
    });
}

function importsOf(file: string): string[] {
    const source = fs.readFileSync(file, 'utf8');
    const pattern =
        /(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s+['"]([^'"]+)['"]/gm;
    return [...source.matchAll(pattern)].map((m) => (m[1] ?? m[2] ?? m[3]) as string);
}

describe('client imports', () => {
    it.each(sourceFiles(SRC).map((f) => [path.relative(SRC, f), f]))(
        '%s takes only zone protocols from @blight/zones',
        (_, file) => {
            const violations = importsOf(file).filter(
                (specifier) =>
                    specifier.startsWith('@blight/zones') &&
                    !/^@blight\/zones\/[\w-]+\/protocol$/.test(specifier)
            );
            expect(violations).toEqual([]);
        }
    );
});
