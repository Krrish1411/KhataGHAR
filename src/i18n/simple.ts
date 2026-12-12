export type SimpleLang = 'en' | 'hi' | 'gu';

const SIMPLE_LANG_KEY = 'growledger_simple_lang';

const SIMPLE_DICT: Record<SimpleLang, Record<string, string>> = {
  en: {
    gharKaCash: 'Ghar ka Cash',
    setupButton: 'Set up Ghar ka Cash',
    setupSubtitle: 'Start one simple cash box for daily home expenses.',
    expenseBtn: 'Kharcha',
    incomeBtn: 'Paisa aaya',
    countBtn: 'Kitna bacha?',
    fullAppLink: 'Poora app',
    weeklyLeft: 'Is hafte {left} bacha, {days} din baaki',
    weeklyOver: 'Is hafte {over} zyada kharch, {days} din baaki',
    setWeeklyBudget: 'Set weekly budget',
    editWeeklyBudget: 'Edit weekly budget',
    budgetPrompt: 'Weekly ghar ka cash budget (0 = hide)',
    shareSummary: 'Share',
    sharedToast: 'Weekly summary ready',
    countTitle: 'Kitna bacha?',
    expectedLabel: 'App ke hisaab se:',
    countedLabel: 'Abhi haath me kitna cash bacha hai?',
    spentPrefix: 'Aaj ka kharcha:',
    correctionPrefix: 'Extra cash mila:',
    equalHint: 'Hisab bilkul barabar hai',
    negativeError: 'Please enter a valid cash amount (0 or higher).',
    save: 'Save',
    cancel: 'Cancel',
    presetsTitle: 'Quick Kharcha',
    editPresets: 'Edit',
    addPreset: 'Add button',
    presetName: 'Item name',
    presetAmount: 'Amount',
    done: 'Done',
    backupNow: 'Backup now',
    backupReady: 'Backup ready',
    lastBackupNever: 'Last backup: Not yet',
    lastBackupToday: 'Last backup: Today',
    lastBackupDays: 'Last backup: {days} days ago',
    backupReminderOld: 'Please take a backup soon (over 14 days)',
  },
  hi: {
    gharKaCash: 'घर का कैश',
    setupButton: 'घर का कैश शुरू करें',
    setupSubtitle: 'रोज़ के घर खर्च के लिए एक आसान कैश बॉक्स।',
    expenseBtn: 'खर्चा',
    incomeBtn: 'पैसा आया',
    countBtn: 'कितना बचा?',
    fullAppLink: 'पूरा ऐप खोलें',
    weeklyLeft: 'इस हफ्ते {left} बचा, {days} दिन बाकी',
    weeklyOver: 'इस हफ्ते {over} ज़्यादा खर्च, {days} दिन बाकी',
    setWeeklyBudget: 'हफ्ते का बजट सेट करें',
    editWeeklyBudget: 'बजट बदलें',
    budgetPrompt: 'हफ्ते का घर कैश बजट (0 = छुपाएं)',
    shareSummary: 'शेयर',
    sharedToast: 'हफ्ते की रिपोर्ट तैयार है',
    countTitle: 'कितना बचा?',
    expectedLabel: 'ऐप के हिसाब से:',
    countedLabel: 'अभी हाथ में कितना कैश बचा है?',
    spentPrefix: 'आज का खर्चा:',
    correctionPrefix: 'अतिरिक्त कैश मिला:',
    equalHint: 'हिसाब बिल्कुल बराबर है',
    negativeError: 'कृपया सही राशि लिखें (0 या उससे ज़्यादा)।',
    save: 'सेव करें',
    cancel: 'रद्द करें',
    presetsTitle: 'झटपट खर्चा',
    editPresets: 'बदलें',
    addPreset: 'नया जोड़ें',
    presetName: 'नाम',
    presetAmount: 'रकम',
    done: 'हो गया',
    backupNow: 'अभी बैकअप लें',
    backupReady: 'बैकअप तैयार है',
    lastBackupNever: 'आख़िरी बैकअप: अभी तक नहीं',
    lastBackupToday: 'आख़िरी बैकअप: आज',
    lastBackupDays: 'आख़िरी बैकअप: {days} दिन पहले',
    backupReminderOld: 'कृपया जल्द बैकअप लें (14 दिन से ज़्यादा हो गए)',
  },
  gu: {
    gharKaCash: 'ઘરનું કેશ',
    setupButton: 'ઘરનું કેશ શરૂ કરો',
    setupSubtitle: 'રોજના ઘરખર્ચ માટે એક સરળ કેશ બોક્સ.',
    expenseBtn: 'ખર્ચ',
    incomeBtn: 'પૈસા આવ્યા',
    countBtn: 'કેટલા બચ્યા?',
    fullAppLink: 'આખી એપ ખોલો',
    weeklyLeft: 'આ અઠવાડિયે {left} બચ્યા, {days} દિવસ બાકી',
    weeklyOver: 'આ અઠવાડિયે {over} વધુ ખર્ચ, {days} દિવસ બાકી',
    setWeeklyBudget: 'અઠવાડિયાનું બજેટ સેટ કરો',
    editWeeklyBudget: 'બજેટ બદલો',
    budgetPrompt: 'અઠવાડિયાનું ઘર કેશ બજેટ (0 = છુપાવો)',
    shareSummary: 'શેર',
    sharedToast: 'અઠવાડિયાનો સારાંશ તૈયાર છે',
    countTitle: 'કેટલા બચ્યા?',
    expectedLabel: 'એપ પ્રમાણે:',
    countedLabel: 'હવે હાથમાં કેટલા રૂપિયા બચ્યા છે?',
    spentPrefix: 'આજનો ખર્ચ:',
    correctionPrefix: 'વધારાના કેશ મળ્યા:',
    equalHint: 'હિસાબ બિલકુલ બરાબર છે',
    negativeError: 'કૃપા કરીને સાચી રકમ લખો (0 કે તેથી વધુ).',
    save: 'સેવ કરો',
    cancel: 'રદ કરો',
    presetsTitle: 'ઝડપી ખર્ચ',
    editPresets: 'ફેરફાર',
    addPreset: 'નવું ઉમેરો',
    presetName: 'નામ',
    presetAmount: 'રકમ',
    done: 'પૂર્ણ',
    backupNow: 'હમણાં બેકઅપ લો',
    backupReady: 'બેકઅપ તૈયાર છે',
    lastBackupNever: 'છેલ્લું બેકઅપ: હજી સુધી નહીં',
    lastBackupToday: 'છેલ્લું બેકઅપ: આજે',
    lastBackupDays: 'છેલ્લું બેકઅપ: {days} દિવસ પહેલાં',
    backupReminderOld: 'કૃપા કરીને જલ્દી બેકઅપ લો (14 દિવસથી વધુ થયા)',
  },
};

export function getSimpleLang(): SimpleLang {
  if (typeof localStorage === 'undefined') return 'en';
  try {
    const saved = localStorage.getItem(SIMPLE_LANG_KEY);
    if (saved === 'hi' || saved === 'gu' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export function setSimpleLang(lang: SimpleLang): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SIMPLE_LANG_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export function tSimple(
  lang: SimpleLang,
  key: string,
  vars?: Record<string, string | number>
): string {
  const template = SIMPLE_DICT[lang]?.[key] ?? SIMPLE_DICT.en[key] ?? key;
  if (!vars) return template;
  return Object.entries(vars).reduce(
    (acc, [k, v]) => acc.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v)),
    template
  );
}
