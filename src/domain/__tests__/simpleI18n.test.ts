import { describe, it, expect } from 'vitest';
import { tSimple } from '../../i18n/simple';

describe('Simple Mode i18n dictionary', () => {
  it('translates core buttons into English, Hindi, and Gujarati', () => {
    expect(tSimple('en', 'expenseBtn')).toBe('Kharcha');
    expect(tSimple('hi', 'expenseBtn')).toBe('खर्चा');
    expect(tSimple('gu', 'expenseBtn')).toBe('ખર્ચ');

    expect(tSimple('hi', 'countBtn')).toBe('कितना बचा?');
    expect(tSimple('gu', 'countBtn')).toBe('કેટલા બચ્યા?');
  });

  it('interpolates variables and falls back to English/key safely', () => {
    expect(tSimple('hi', 'weeklyLeft', { left: '₹1,200', days: 3 })).toBe(
      'इस हफ्ते ₹1,200 बचा, 3 दिन बाकी'
    );
    expect(tSimple('gu', 'lastBackupDays', { days: 5 })).toBe(
      'છેલ્લું બેકઅપ: 5 દિવસ પહેલાં'
    );
    expect(tSimple('hi', 'nonexistent_key')).toBe('nonexistent_key');
  });
});
