import { defineProject } from 'vitest/config';

export default defineProject({
    test: {
        name: 'zones',
        include: ['tests/**/*.test.ts'],
        testTimeout: 15000,
    },
});
