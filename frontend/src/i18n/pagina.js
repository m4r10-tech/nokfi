/** Como `t`, para los textos de `paginas/`: pageTexts(texts)('fr')('settings.sent', { email }). */
export const pageTexts = (texts) => (lang) => (key, vars = {}) => key.split('.').reduce((o, k) => o[k], texts[lang] || texts.es).replace(/\{(\w+)\}/g, (m, v) => vars[v] ?? m);
