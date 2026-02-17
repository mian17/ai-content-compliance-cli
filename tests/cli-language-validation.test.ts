import { SUPPORTED_LANGUAGES } from '../src/types.js';

describe('CLI Language Validation', () => {
  test('SUPPORTED_LANGUAGES contains expected languages', () => {
    expect(SUPPORTED_LANGUAGES).toEqual({
      en: 'English',
      vi: 'Vietnamese'
    });
  });

  test('English is valid language code', () => {
    expect(SUPPORTED_LANGUAGES).toHaveProperty('en');
    expect(SUPPORTED_LANGUAGES['en']).toBe('English');
  });

  test('Vietnamese is valid language code', () => {
    expect(SUPPORTED_LANGUAGES).toHaveProperty('vi');
    expect(SUPPORTED_LANGUAGES['vi']).toBe('Vietnamese');
  });
});
