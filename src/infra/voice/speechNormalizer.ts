const ABBREV_MAP: Array<[RegExp, string]> = [
  [/\be\.g\.,?/gi, 'for example,'],
  [/\bi\.e\.,?/gi, 'that is,'],
  [/\betc\.(?=\s|$|[),;])/gi, 'and so on'],
  [/\bvs\.(?=\s|$)/gi, 'versus'],
  [/\bw\/o\b/gi, 'without'],
  [/\bw\/(?=\s|[a-z])/gi, 'with '],
  [/\bapprox\.(?=\s|\d)/gi, 'approximately'],
  [/\bcf\.(?=\s)/gi, 'compare'],
  [/\bAKA\b/g, 'also known as'],
  [/\bFYI\b/g, 'for your information'],
  [/\bTL;DR\b/gi, 'in short'],
];

const SYMBOL_MAP: Array<[RegExp, string]> = [
  [/->|=>|→/g, ' to '],
  [/!==|!=/g, ' not equal to '],
  [/===|==/g, ' equals '],
  [/&&/g, ' and '],
  [/\|\|/g, ' or '],
  [/\s*&\s*/g, ' and '],
  [/\s*\|\s*/g, ', '],
  [/\s*;\s*/g, '. '],
  [/\s+[—–-]{1,2}\s+/g, ', '],
];

export function normalizeForSpeech(text: string): string {
  let out = text
    .replace(/```[\s\S]*?```/g, ' Code snippet shown in chat. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/^\s{0,3}#{1,6}\s+(.+)$/gm, '$1. ')
    .replace(/^\s*(?:[-*•+]|\d+[.)])\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/[*_~]+/g, '');

  for (const [re, rep] of ABBREV_MAP) out = out.replace(re, rep);
  for (const [re, rep] of SYMBOL_MAP) out = out.replace(re, rep);

  out = out
    .replace(/([A-Za-z0-9])\/([A-Za-z0-9])/g, '$1 or $2')
    .replace(/:\s*$/gm, '. ')
    .replace(/:\s+/g, ', ')
    .replace(/\n+/g, '. ')
    .replace(/\(\s*\)/g, '')
    .replace(/\s*,\s*\./g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/,\s*,+/g, ',')
    .replace(/\s+([,.!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  return out.slice(0, 700);
}
