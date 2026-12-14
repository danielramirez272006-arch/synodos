export const IDIOMAS_SOPORTADOS = [
  { codigo: 'es', corto: 'ES', nombreNativo: 'Español', region: 'Costa Rica / LATAM', ttsLang: 'es-CR' },
  { codigo: 'en', corto: 'EN', nombreNativo: 'English', region: 'US / Global', ttsLang: 'en-US' },
  { codigo: 'fr', corto: 'FR', nombreNativo: 'Français', region: 'France / Global', ttsLang: 'fr-FR' },
  { codigo: 'de', corto: 'DE', nombreNativo: 'Deutsch', region: 'Deutschland / EU', ttsLang: 'de-DE' },
  { codigo: 'pt', corto: 'PT', nombreNativo: 'Português', region: 'Brasil / Global', ttsLang: 'pt-BR' },
  { codigo: 'it', corto: 'IT', nombreNativo: 'Italiano', region: 'Italia / Global', ttsLang: 'it-IT' },
  { codigo: 'zh', corto: 'ZH', nombreNativo: '中文', region: '简体中文 / Global', ttsLang: 'zh-CN' },
  { codigo: 'ja', corto: 'JA', nombreNativo: '日本語', region: '日本 / Global', ttsLang: 'ja-JP' },
  { codigo: 'ko', corto: 'KO', nombreNativo: '한국어', region: '대한민국 / Global', ttsLang: 'ko-KR' },
  { codigo: 'ru', corto: 'RU', nombreNativo: 'Русский', region: 'Global / RU', ttsLang: 'ru-RU' }
];

import TRADUCCIONES_ES from './locales/translations/es.json';

export { TRADUCCIONES_ES };

const cargadoresTraducciones = {
  en: () => import('./locales/translations/en.json'),
  fr: () => import('./locales/translations/fr.json'),
  de: () => import('./locales/translations/de.json'),
  pt: () => import('./locales/translations/pt.json'),
  it: () => import('./locales/translations/it.json'),
  zh: () => import('./locales/translations/zh.json'),
  ja: () => import('./locales/translations/ja.json'),
  ko: () => import('./locales/translations/ko.json'),
  ru: () => import('./locales/translations/ru.json')
};

export async function cargarTraducciones(codigo) {
  if (codigo === 'es') return TRADUCCIONES_ES;
  const cargar = cargadoresTraducciones[codigo];
  if (!cargar) return TRADUCCIONES_ES;
  return (await cargar()).default;
}

// Traducciones literales para tl(): un archivo por idioma, cargado solo cuando ese idioma está activo.
const cargadoresLiterales = {
  en: () => import('./locales/literals/en.json'),
  fr: () => import('./locales/literals/fr.json'),
  de: () => import('./locales/literals/de.json'),
  pt: () => import('./locales/literals/pt.json'),
  it: () => import('./locales/literals/it.json'),
  zh: () => import('./locales/literals/zh.json'),
  ja: () => import('./locales/literals/ja.json'),
  ko: () => import('./locales/literals/ko.json'),
  ru: () => import('./locales/literals/ru.json')
};

export async function cargarLiterales(codigo) {
  const cargar = cargadoresLiterales[codigo];
  if (!cargar) return {};
  return (await cargar()).default;
}
