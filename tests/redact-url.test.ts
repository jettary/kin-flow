import { expect, test } from 'vitest';
import { redactUrl } from '../src/lib/redact-url';

test('analytics URLs keep campaign tags and drop invite codes, family ids and fragments', () => {
  expect(redactUrl('https://x.test/?invite=SECRET&utm_source=meta&family=1#a')).toBe(
    'https://x.test/?utm_source=meta',
  );
  expect(redactUrl('https://x.test/privacy')).toBe('https://x.test/privacy');
});
