import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('imports nothing from outside src/shared except Lit', () => {
  const files = readdirSync('src/shared');
  expect(files.length).toBeGreaterThan(2);
  const imports = files.flatMap((file) =>
    [...readFileSync(`src/shared/${file}`, 'utf8').matchAll(/from '([^']+)'/g)].map(([, from]) => ({
      file,
      from,
    })),
  );
  expect(imports.filter(({ from = '' }) => !/^(lit(\/.*)?|\.\/[\w-]+)$/.test(from))).toEqual([]);
});
