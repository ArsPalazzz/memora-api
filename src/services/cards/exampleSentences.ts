const PLACEHOLDERS = new Set([
  'smth',
  'smb',
  'sth',
  'sb',
  'smt',
  'smbd',
  'something',
  'someone',
  'somebody',
  'somewhere',
  'someplace',
  'anything',
  'anyone',
  'anybody',
  'one',
  "one's",
  "someone's",
  "somebody's",
]);

const FUNCTION_WORDS = new Set([
  'a',
  'an',
  'the',
  'to',
  'of',
  'for',
  'with',
  'on',
  'off',
  'up',
  'in',
  'out',
  'at',
  'by',
  'from',
  'into',
  'onto',
  'upon',
  'about',
  'over',
  'after',
  'before',
  'through',
  'around',
  'away',
  'back',
  'down',
  'along',
  'across',
  'apart',
  'as',
  'and',
  'or',
  'but',
  'if',
  'than',
  'that',
]);

const IRREGULAR_FORMS: Record<string, string[]> = {
  be: ['am', 'is', 'are', 'was', 'were', 'been', 'being'],
  have: ['has', 'had', 'having'],
  do: ['does', 'did', 'done', 'doing'],
  go: ['goes', 'went', 'gone', 'going'],
  take: ['takes', 'took', 'taken', 'taking'],
  get: ['gets', 'got', 'gotten', 'getting'],
  make: ['makes', 'made', 'making'],
  come: ['comes', 'came', 'coming'],
  see: ['sees', 'saw', 'seen', 'seeing'],
  know: ['knows', 'knew', 'known', 'knowing'],
  think: ['thinks', 'thought', 'thinking'],
  give: ['gives', 'gave', 'given', 'giving'],
  find: ['finds', 'found', 'finding'],
  tell: ['tells', 'told', 'telling'],
  become: ['becomes', 'became', 'becoming'],
  leave: ['leaves', 'left', 'leaving'],
  feel: ['feels', 'felt', 'feeling'],
  bring: ['brings', 'brought', 'bringing'],
  begin: ['begins', 'began', 'begun', 'beginning'],
  keep: ['keeps', 'kept', 'keeping'],
  hold: ['holds', 'held', 'holding'],
  write: ['writes', 'wrote', 'written', 'writing'],
  stand: ['stands', 'stood', 'standing'],
  hear: ['hears', 'heard', 'hearing'],
  let: ['lets', 'letting'],
  mean: ['means', 'meant', 'meaning'],
  set: ['sets', 'setting'],
  meet: ['meets', 'met', 'meeting'],
  run: ['runs', 'ran', 'running'],
  pay: ['pays', 'paid', 'paying'],
  sit: ['sits', 'sat', 'sitting'],
  speak: ['speaks', 'spoke', 'spoken', 'speaking'],
  lie: ['lies', 'lay', 'lain', 'lying'],
  lead: ['leads', 'led', 'leading'],
  read: ['reads', 'reading'],
  grow: ['grows', 'grew', 'grown', 'growing'],
  lose: ['loses', 'lost', 'losing'],
  fall: ['falls', 'fell', 'fallen', 'falling'],
  send: ['sends', 'sent', 'sending'],
  build: ['builds', 'built', 'building'],
  understand: ['understands', 'understood', 'understanding'],
  draw: ['draws', 'drew', 'drawn', 'drawing'],
  break: ['breaks', 'broke', 'broken', 'breaking'],
  spend: ['spends', 'spent', 'spending'],
  cut: ['cuts', 'cutting'],
  rise: ['rises', 'rose', 'risen', 'rising'],
  drive: ['drives', 'drove', 'driven', 'driving'],
  buy: ['buys', 'bought', 'buying'],
  wear: ['wears', 'wore', 'worn', 'wearing'],
  choose: ['chooses', 'chose', 'chosen', 'choosing'],
  put: ['puts', 'putting'],
  catch: ['catches', 'caught', 'catching'],
  teach: ['teaches', 'taught', 'teaching'],
  win: ['wins', 'won', 'winning'],
  hide: ['hides', 'hid', 'hidden', 'hiding'],
  shake: ['shakes', 'shook', 'shaken', 'shaking'],
  throw: ['throws', 'threw', 'thrown', 'throwing'],
  fly: ['flies', 'flew', 'flown', 'flying'],
  eat: ['eats', 'ate', 'eaten', 'eating'],
  drink: ['drinks', 'drank', 'drunk', 'drinking'],
  sleep: ['sleeps', 'slept', 'sleeping'],
  swim: ['swims', 'swam', 'swum', 'swimming'],
  sing: ['sings', 'sang', 'sung', 'singing'],
  ring: ['rings', 'rang', 'rung', 'ringing'],
  sell: ['sells', 'sold', 'selling'],
  say: ['says', 'said', 'saying'],
};

const BOUNDARY_START = '(?<![\\p{L}\\p{N}])';
const BOUNDARY_END = '(?![\\p{L}\\p{N}])';
const MAX_TOKEN_GAP = 6;
const MAX_PLACEHOLDER_GAP = 16;
const MAX_SENTENCE_LENGTH = 300;
const PLACEHOLDER_PATTERN =
  /\([^)]*\)|\[[^\]]*\]|\b(?:smth|smb|sth|sb|smt|smbd|something|someone|somebody|somewhere|someplace|anything|anyone|anybody|one's)\b/i;

export function parseExamplesResponse(text: string, words: string[]): string[] {
  return text
    .split('\n')
    .map((line) =>
      line
        .replace(/^\d+[\.\)]\s*/, '')
        .replace(/^[\-\*•]\s*/, '')
        .replace(/^["']|["']$/g, '')
        .replace(/^Here (are|is)\s+/i, '')
        .replace(/^Examples?:\s*/i, '')
        .replace(/^For the words? .*:\s*/i, '')
        .trim()
    )
    .filter((line) => {
      if (line.length < 10 || line.length > MAX_SENTENCE_LENGTH) return false;
      if (!line.endsWith('.') && !line.endsWith('!') && !line.endsWith('?')) return false;
      if (line.startsWith('Sure') || line.startsWith('Of course') || line.startsWith('The words')) {
        return false;
      }

      return words.some((word) => exampleMatchesCardTerm(line, word));
    })
    .slice(0, 10);
}

export function exampleMatchesCardTerm(sentence: string, term: string): boolean {
  const variants = normalizeCardTermVariants(term);
  if (variants.length === 0) {
    return sentence.toLowerCase().includes(term.trim().toLowerCase());
  }

  const maxGap = PLACEHOLDER_PATTERN.test(term) ? MAX_PLACEHOLDER_GAP : MAX_TOKEN_GAP;
  return variants.some((tokens) => phraseMatchesSentence(sentence, tokens, maxGap));
}

export function normalizeCardTermVariants(term: string): string[][] {
  const cleaned = term
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[…]+/g, ' ')
    .replace(/\.{2,}/g, ' ')
    .replace(/[^\p{L}\p{N}'\-\s,]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return [];

  const parts = cleaned
    .split(',')
    .map((part) => normalizeCardTermTokens(part))
    .filter((tokens) => tokens.length > 0);

  return expandCommaSeparatedAlternatives(parts);
}

function normalizeCardTermTokens(part: string): string[] {
  const tokens = part
    .split(/\s+/)
    .map((token) => token.replace(/^'+|'+$/g, ''))
    .filter((token) => token.length > 0 && !PLACEHOLDERS.has(token));

  if (tokens[0] === 'to' && tokens.length > 1) {
    tokens.shift();
  }

  return tokens;
}

function expandCommaSeparatedAlternatives(parts: string[][]): string[][] {
  if (parts.length <= 1 || parts[0].length < 2) {
    return parts;
  }

  const trailingAlternatives: string[][] = [];
  for (const part of parts.slice(1)) {
    const alternatives = splitCoordinatedTokens(part);
    if (alternatives.length === 0 || alternatives.some((tokens) => tokens.length !== 1)) {
      return parts;
    }
    trailingAlternatives.push(...alternatives);
  }

  const prefix = parts[0].slice(0, -1);
  return [parts[0], ...trailingAlternatives.map((tokens) => [...prefix, tokens[0]])];
}

function splitCoordinatedTokens(tokens: string[]): string[][] {
  const groups: string[][] = [[]];

  for (const token of tokens) {
    if (token === 'or' || token === 'and') {
      if (groups[groups.length - 1].length > 0) {
        groups.push([]);
      }
      continue;
    }
    groups[groups.length - 1].push(token);
  }

  return groups.filter((group) => group.length > 0);
}

function phraseMatchesSentence(sentence: string, tokens: string[], maxGap: number): boolean {
  const parts = tokens.map(
    (token) => `${BOUNDARY_START}${tokenPattern(token)}${BOUNDARY_END}`
  );
  const gap = `(?:[^\\p{L}\\p{N}]+[\\p{L}\\p{N}]+){0,${maxGap}}[^\\p{L}\\p{N}]+`;
  const pattern = parts.join(tokens.length === 1 ? '' : gap);

  return new RegExp(pattern, 'iu').test(sentence);
}

function tokenPattern(token: string): string {
  const forms = [...wordForms(token)].sort((a, b) => b.length - a.length);
  return `(?:${forms.map(escapeRegex).join('|')})`;
}

function wordForms(token: string): Set<string> {
  if (IRREGULAR_FORMS[token]) {
    return new Set([token, ...IRREGULAR_FORMS[token]]);
  }

  if (FUNCTION_WORDS.has(token) || token.length <= 2) {
    return new Set([token]);
  }

  const forms = new Set<string>([token]);

  if (token.endsWith('ie')) {
    forms.add(`${token}s`);
    forms.add(`${token}d`);
    forms.add(`${token.slice(0, -2)}ying`);
    return forms;
  }

  if (token.endsWith('y') && token.length > 2 && !isVowel(token[token.length - 2])) {
    const stem = token.slice(0, -1);
    forms.add(`${stem}ies`);
    forms.add(`${stem}ied`);
    forms.add(`${token}ing`);
    return forms;
  }

  if (token.endsWith('e')) {
    forms.add(`${token}s`);
    forms.add(`${token}d`);
    forms.add(`${token.slice(0, -1)}ing`);
    return forms;
  }

  if (/(?:s|x|z|ch|sh|o)$/.test(token)) {
    forms.add(`${token}es`);
  } else {
    forms.add(`${token}s`);
  }

  forms.add(`${token}ed`);
  forms.add(`${token}ing`);

  if (shouldDoubleFinalConsonant(token)) {
    const doubled = `${token}${token[token.length - 1]}`;
    forms.add(`${doubled}ed`);
    forms.add(`${doubled}ing`);
  }

  return forms;
}

function shouldDoubleFinalConsonant(token: string): boolean {
  return token.length <= 4 && /[^aeiou][aeiou][^aeiouwxy]$/i.test(token);
}

function isVowel(char: string): boolean {
  return 'aeiou'.includes(char);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
