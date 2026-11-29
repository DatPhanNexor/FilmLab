import { describe, expect, it } from 'vitest';
import { resources } from '../src/i18n';

function flattenKeys(node: unknown, prefix = ''): string[] {
  const keys: string[] = [];
  if (Array.isArray(node)) {
    expect(node.length).toBeGreaterThan(0);
    node.forEach((item, idx) => {
      keys.push(...flattenKeys(item, `${prefix}[${idx}]`));
    });
    return keys.sort();
  }
  if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      const fullKey = prefix ? `${prefix}.${key}` : key;
      keys.push(...flattenKeys(value, fullKey));
    }
    return keys.sort();
  }
  if (typeof node === 'string') {
    expect(node.trim().length, `Empty translation string at ${prefix}`).toBeGreaterThan(0);
    keys.push(prefix);
  }
  return keys.sort();
}

describe('Bilingual Localization Key Parity (VI | EN)', () => {
  const namespaces = Object.keys(resources.vi) as Array<keyof typeof resources.vi>;

  it('has identical namespace lists across all 18 VI and EN namespaces', () => {
    expect(Object.keys(resources.en).sort()).toEqual(Object.keys(resources.vi).sort());
    expect(namespaces).toHaveLength(18);
  });

  for (const ns of namespaces) {
    it(`has 100% recursive key/array parity and non-empty strings for namespace "${ns}"`, () => {
      const viKeys = flattenKeys(resources.vi[ns]);
      const enKeys = flattenKeys(resources.en[ns]);
      expect(enKeys).toEqual(viKeys);
      expect(viKeys.length).toBeGreaterThan(0);
    });
  }
});
