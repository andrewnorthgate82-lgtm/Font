/*
 * What counts as "needs a source", in one place.
 *
 * The owner's complaint was blunt: "every piece of content gets rejected at the
 * fact-check step." He was right, and it was a design fault rather than bad luck.
 * The rule shipped in the fact_checker prompt was:
 *
 *     بدون منبع ورودی، verdict همیشه «نیازمند منبع» است
 *
 * His studio has no sources at all (an empty `sources` table is the normal state
 * on day one), so *every* sentence of *every* script was marked unsourced --
 * including pure teaching like "rumours spread by stirring up emotion". Gate 2
 * could then never be auto-approved, and the only way forward was to reject.
 *
 * The distinction that was missing is the one a human editor makes without
 * thinking:
 *
 *   - an **external fact** (a number, a percentage, a date, the name of a person
 *     or organisation, a quotation, a news event) must have a source, because if
 *     it is wrong the channel is wrong in public;
 *   - an **educational statement** (a method, a definition, a checklist, an
 *     advice, a hypothetical example) is the channel's own teaching. It has no
 *     source to cite and needs none. Demanding one would mean the channel could
 *     never publish its own expertise.
 *
 * Only the first kind can block publication. This module is that distinction as
 * code, so the worker, the autopilot policy and the panel all agree on it.
 */

/* Verdicts that mean "do not publish this". Everything else is informative. */
export const UNSUPPORTED_VERDICTS = ['نیازمند منبع', 'نادرست', 'گمراه‌کننده'];

/* The claim kind that requires a source. */
export const EXTERNAL_CLAIM = 'واقعیت بیرونی';

/*
 * Digits, but only where they carry a quantity.
 *
 * A numbered checklist ("۱. منبع را ببین") is not a statistic, and treating its
 * numerals as facts is how a teaching post gets sent to a fact-checker for no
 * reason -- the exact failure this module exists to stop. So enumerators are
 * removed first, and a bare single digit is never enough on its own.
 */
const NUM = '[0-9۰-۹]';
const ENUMERATOR_LINE = new RegExp(`^\\s*${NUM}{1,2}\\s*[.)\\-–—،:]`, 'gm');
const ENUMERATOR_INLINE = new RegExp(`(گام|مرحله|قدم|نکته|مورد|شمارهٔ?|بخش|قسمت|اسلاید|بیت|روز|هفته|ماه)\\s*${NUM}{1,3}`, 'g');
/* A percentage is always a statistic, whatever the digits look like. */
const PERCENT = new RegExp(`${NUM}+\\s*(درصد|٪)`);
const QUANTITY_WORDS = /(میلیون|میلیارد|هزار\s*(نفر|تومان|ریال)|برابر|ساله)/;
/* Three or more digits is a number nobody writes by accident; one or two digits
   next to a unit is a quantity; a lone bare digit is noise. */
const BIG_NUMBER = new RegExp(`${NUM}{3,}`);
const DIGIT = new RegExp(NUM);
/* A Jalali or Gregorian year, or a full date. */
const YEAR = /(1[23][0-9۰-۹]{2}|20[0-9]{2})/;
/* A quoted sentence long enough to be attributed to somebody. */
const QUOTE = /«[^»]{12,}»/;
const CURRENCY = /(تومان|ریال|دلار|یورو)/;

/**
 * Does this script make a statement that only a source can settle?
 *
 * Returns `{ needed, reason }`. `needed: false` is not "skip the check" -- it
 * means there is nothing in the text a source could confirm or refute, so the
 * honest result is a pass with a note, not a billable model call that can only
 * guess.
 */
export function externalClaimScan(script = {}) {
  const claims = Array.isArray(script?.claims_list) ? script.claims_list.filter(Boolean) : [];
  if (claims.length) return { needed: true, reason: 'CLAIMS_DECLARED', claims: claims.length };
  const parts = [
    script?.post_body,
    ...(Array.isArray(script?.beats) ? script.beats.flatMap(b => [b?.voiceover, b?.on_screen_text]) : []),
    ...(Array.isArray(script?.slides) ? script.slides.flatMap(s => [s?.headline, s?.body]) : []),
    script?.caption
  ].filter(value => typeof value === 'string');
  const raw = parts.join(' ');
  if (!raw.trim()) return { needed: true, reason: 'EMPTY_SCRIPT' };
  /* Strip list numbering before looking for numbers, so "۱. منبع را ببین" is
     read as a step and not as a statistic. */
  const text = raw.replace(ENUMERATOR_LINE, ' ').replace(ENUMERATOR_INLINE, ' ');
  if (PERCENT.test(text) || BIG_NUMBER.test(text) || QUANTITY_WORDS.test(text)) return { needed: true, reason: 'HAS_QUANTITY' };
  if (YEAR.test(text)) return { needed: true, reason: 'HAS_DATE' };
  /* A two-digit number right before a percent sign or a currency is caught
     above; a bare digit left over is a stray numeral, not a claim. */
  void DIGIT;
  if (QUOTE.test(text)) return { needed: true, reason: 'HAS_QUOTE' };
  if (CURRENCY.test(text)) return { needed: true, reason: 'HAS_PRICE' };
  return { needed: false, reason: 'NO_EXTERNAL_CLAIM' };
}

/** Claims the fact-checker refused to stand behind. */
export function unsupportedClaims(fact = {}) {
  const claims = Array.isArray(fact?.claims) ? fact.claims : [];
  return claims.filter(claim => {
    const verdict = String(claim?.verdict || '').trim();
    /* An empty verdict is an unfinished judgement, so it blocks. A verdict the
       checker invented that is not in the list is treated as informative: the
       model writing a synonym must not stop a post. */
    return !verdict || UNSUPPORTED_VERDICTS.includes(verdict);
  });
}

/**
 * The fact-check as a publishability decision.
 *
 * `pass` is the model's own summary; this is what the gates act on. A fact-check
 * with no claims is a pass *only* when the checker said so explicitly -- an
 * empty report that still says `needs_changes` is respected as written.
 */
export function factVerdict(fact) {
  if (!fact || typeof fact !== 'object') return { ok: false, reason: 'FACT_CHECK_MISSING' };
  const overall = String(fact.overall || '').toLowerCase();
  const unsupported = unsupportedClaims(fact);
  if (overall !== 'pass') return { ok: false, reason: `FACT_OVERALL_${overall.toUpperCase() || 'UNKNOWN'}`, unsupported };
  if (unsupported.length) return { ok: false, reason: 'CLAIMS_UNSUPPORTED', unsupported };
  const flags = [].concat(fact.risk_flags || [], fact.needs_info || []).filter(Boolean);
  if (flags.length) return { ok: false, reason: 'FACT_FLAGS_PRESENT', unsupported, flags };
  return { ok: true, reason: 'CLEAN_FACT_CHECK', unsupported };
}

/**
 * A deterministic pass for a text that makes no external claim.
 *
 * Recorded in the same `fact_check_json` shape so every downstream reader --
 * gate policy, panel, Telegram -- works unchanged. `checked_by` makes it
 * obvious in the audit trail that no model was asked, so nobody later mistakes
 * this for a real fact-check of a factual text.
 */
export function structuralPass(reason = 'NO_EXTERNAL_CLAIM') {
  const notes = {
    NO_EXTERNAL_CLAIM: 'این متن عدد، آمار، تاریخ، نقل‌قول یا خبر بیرونی ندارد؛ چیزی برای منبع‌دار کردن وجود نداشت، پس راستی‌آزمایی لازم نشد.',
    CLAIMS_EMPTY: 'سناریو هیچ ادعای بیرونی‌ای معرفی نکرده است؛ راستی‌آزمایی لازم نشد.'
  };
  return {
    overall: 'pass',
    claims: [],
    notes: notes[reason] || notes.NO_EXTERNAL_CLAIM,
    checked_by: 'structural',
    check_reason: reason,
    risk_flags: [],
    needs_info: []
  };
}
