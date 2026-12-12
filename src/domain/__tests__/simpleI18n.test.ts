import { describe, it, expect } from 'vitest';
import { tSimple } from '../../i18n/simple';

describe('Simple Mode i18n dictionary', () => {
  it('translates core buttons into pure English, Hindi, and Gujarati', () => {
    expect(tSimple('en', 'expenseBtn')).toBe('Expense');
    expect(tSimple('en', 'incomeBtn')).toBe('Received');
    expect(tSimple('en', 'countBtn')).toBe('Count Cash');

    expect(tSimple('hi', 'expenseBtn')).toBe('खर्च');
    expect(tSimple('hi', 'incomeBtn')).toBe('पैसे मिले');
    expect(tSimple('hi', 'countBtn')).toBe('कैश गिनें');

    expect(tSimple('gu', 'expenseBtn')).toBe('ખર્ચ');
    expect(tSimple('gu', 'incomeBtn')).toBe('પૈસા મળ્યા');
    expect(tSimple('gu', 'countBtn')).toBe('કેશ ગણો');
  });

  it('interpolates variables and falls back to English/key safely', () => {
    expect(tSimple('en', 'weeklyLeft', { left: '₹1,200', days: 3 })).toBe(
      '₹1,200 left this week · 3 days left'
    );
    expect(tSimple('hi', 'weeklyLeft', { left: '₹1,200', days: 3 })).toBe(
      'इस हफ्ते ₹1,200 बचा · 3 दिन बाकी'
    );
    expect(tSimple('gu', 'lastBackupDays', { days: 5 })).toBe(
      'છેલ્લું બેકઅપ: 5 દિવસ પહેલાં'
    );
    expect(tSimple('hi', 'nonexistent_key')).toBe('nonexistent_key');
  });
});
