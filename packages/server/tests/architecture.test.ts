import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Functional core, imperative shell — enforced. Each part lists what it may import.
 * Relative imports are resolved to their part ; bare imports (packages, `node:*`) are checked
 * against the part's allowed packages.
 */
type Part = 'core' | 'shell' | 'main';

const RULES: Record<Part, { parts: Part[]; packages: RegExp }> = {
    // State, rules and use cases : no I/O, no node, no framework. Shares the wire protocol types.
    core: { parts: ['core'], packages: /^@blight\/protocol$/ },
    // Sockets, HTTP, chat, child processes, and the wiring of it all
    shell: {
        parts: ['core', 'shell'],
        packages:
            /^(node:.*|zod|@blight\/protocol|@blight\/zones|ws|koa|@koa\/router|koa-static|@laboralphy\/o876-txat)$/,
    },
    main: { parts: ['shell'], packages: /^node:.*$/ },
};

const SRC = path.resolve(import.meta.dirname, '../src');

function partOf(file: string): Part {
    const relative = path.relative(SRC, file);
    const top = relative.split(path.sep)[0] ?? '';
    if (top === 'main.ts') {
        return 'main';
    }
    if (top in RULES) {
        return top as Part;
    }
    throw new Error(`File outside of core/ and shell/: src/${relative} — add it to RULES`);
}

function sourceFiles(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        return entry.isDirectory() ? sourceFiles(full) : full.endsWith('.ts') ? [full] : [];
    });
}

function importsOf(file: string): string[] {
    const source = fs.readFileSync(file, 'utf8');
    const pattern =
        /(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;
    return [...source.matchAll(pattern)].map((m) => (m[1] ?? m[2]) as string);
}

function classesOf(file: string): string[] {
    const source = fs.readFileSync(file, 'utf8');
    return [...source.matchAll(/^export\s+(?:abstract\s+)?class\s+(\w+)/gm)].map((m) => m[1]!);
}

describe('architecture', () => {
    const files = sourceFiles(SRC);

    it.each(files.map((f) => [path.relative(SRC, f), f]))(
        '%s respects the dependency rule',
        (_, file) => {
            const part = partOf(file);
            const rule = RULES[part];
            const violations = importsOf(file).filter((specifier) => {
                if (specifier.startsWith('.')) {
                    const target = partOf(path.resolve(path.dirname(file), specifier));
                    return !rule.parts.includes(target);
                }
                return !rule.packages.test(specifier);
            });
            expect(violations, `${part} may not import these`).toEqual([]);
        }
    );

    it.each(files.map((f) => [path.relative(SRC, f), f]))(
        '%s holds at most one class, named after the file',
        (_, file) => {
            const classes = classesOf(file);
            expect(classes.length).toBeLessThanOrEqual(1);
            if (classes.length === 1) {
                expect(classes[0]).toBe(path.basename(file, '.ts'));
            }
        }
    );
});
