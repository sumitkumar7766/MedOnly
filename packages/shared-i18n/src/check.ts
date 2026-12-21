import { i18nResources, SUPPORTED_LANGUAGE_CODES } from './index';

function flatten(obj: Record<string, unknown>, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      Object.assign(out, flatten(v as Record<string, unknown>, key));
    } else {
      out[key] = typeof v === 'string' ? v : '';
    }
  }
  return out;
}

const base = flatten(i18nResources.en.translation as unknown as Record<string, unknown>);
const baseKeys = Object.keys(base).sort();
let hasErrors = false;

console.log(`Checking ${SUPPORTED_LANGUAGE_CODES.length} locales against ${baseKeys.length} English base keys...\n`);

for (const code of SUPPORTED_LANGUAGE_CODES) {
  const dict = flatten(i18nResources[code].translation as unknown as Record<string, unknown>);
  const keys = Object.keys(dict);
  const missing = baseKeys.filter((k) => !(k in dict));
  const extra = keys.filter((k) => !(k in base));
  const empty = keys.filter((k) => !dict[k] || dict[k].trim().length === 0);

  const pct = Math.round(((baseKeys.length - missing.length - empty.length) / baseKeys.length) * 100);
  console.log(`[${code}] keys=${keys.length} completeness=${pct}% missing=${missing.length} extra=${extra.length} empty=${empty.length}`);

  if (missing.length || extra.length || empty.length) {
    hasErrors = true;
    if (missing.length) console.error(`  missing:`, missing);
    if (extra.length) console.error(`  extra:`, extra);
    if (empty.length) console.error(`  empty:`, empty);
  }
}

if (hasErrors) {
  console.error('\n❌ i18n validation failed.');
  process.exit(1);
}
console.log('\n✅ All 5 locales passed 100% key parity & non-empty validation!');
