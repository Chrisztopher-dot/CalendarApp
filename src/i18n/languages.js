import { sv } from 'date-fns/locale/sv';
import { enUS } from 'date-fns/locale/en-US';
import { de } from 'date-fns/locale/de';
import { es } from 'date-fns/locale/es';
import { fr } from 'date-fns/locale/fr';
import { nb } from 'date-fns/locale/nb';
import { da } from 'date-fns/locale/da';
import { fi } from 'date-fns/locale/fi';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', shortLabel: 'EN', flag: '🇺🇸', bcp47: 'en-US', aiName: 'English', dateLocale: enUS, weekPrefix: 'W', weekWord: 'Week' },
  { code: 'sv', label: 'Svenska', shortLabel: 'SV', flag: '🇸🇪', bcp47: 'sv-SE', aiName: 'Swedish', dateLocale: sv, weekPrefix: 'v.', weekWord: 'Vecka' },
  { code: 'de', label: 'Deutsch', shortLabel: 'DE', flag: '🇩🇪', bcp47: 'de-DE', aiName: 'German', dateLocale: de, weekPrefix: 'KW', weekWord: 'Woche' },
  { code: 'es', label: 'Español', shortLabel: 'ES', flag: '🇪🇸', bcp47: 'es-ES', aiName: 'Spanish', dateLocale: es, weekPrefix: 'S', weekWord: 'Semana' },
  { code: 'fr', label: 'Français', shortLabel: 'FR', flag: '🇫🇷', bcp47: 'fr-FR', aiName: 'French', dateLocale: fr, weekPrefix: 'S', weekWord: 'Semaine' },
  { code: 'nb', label: 'Norsk', shortLabel: 'NO', flag: '🇳🇴', bcp47: 'nb-NO', aiName: 'Norwegian Bokmål', dateLocale: nb, weekPrefix: 'u.', weekWord: 'Uke' },
  { code: 'da', label: 'Dansk', shortLabel: 'DA', flag: '🇩🇰', bcp47: 'da-DK', aiName: 'Danish', dateLocale: da, weekPrefix: 'u.', weekWord: 'Uge' },
  { code: 'fi', label: 'Suomi', shortLabel: 'FI', flag: '🇫🇮', bcp47: 'fi-FI', aiName: 'Finnish', dateLocale: fi, weekPrefix: 'vk', weekWord: 'Viikko' },
];

export const LANGUAGE_CODES = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));

export function getLanguageInfo(code) {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code) || SUPPORTED_LANGUAGES[0];
}
