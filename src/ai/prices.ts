// What a request to Claude costs, in US dollars (the providers bill in dollars). Prices per million tokens, as
// published by Anthropic (platform.claude.com/docs/en/about-claude/pricing, checked 06.12.2026); writing to the prompt
// cache (5 minutes) costs 1.25 × the input price. Reading from it costs 0.05 × on Opus 5.5 and Sonnet 5.5, 0.025 × on
// Fable 5.1 and 5.2, 0.1 × on the others.

export interface Price {
  input: number;
  output: number;
  cacheRead: number;
}

export const PRICES: Record<string, Price> = {
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01 },
  'claude-fable-5-2': { input: 8, output: 40, cacheRead: 0.2 },
  'claude-fable-5-1': { input: 10, output: 50, cacheRead: 0.25 },
  'claude-opus-5': { input: 5, output: 25, cacheRead: 0.5 },
  'claude-opus-4-8': { input: 5, output: 25, cacheRead: 0.5 },
  'claude-opus-4-7': { input: 5, output: 25, cacheRead: 0.5 },
  'claude-sonnet-5': { input: 2, output: 10, cacheRead: 0.2 },
  'claude-sonnet-4-6': { input: 3, output: 15, cacheRead: 0.3 },
  'claude-haiku-4-5': { input: 1, output: 5, cacheRead: 0.1 },
};

export interface Usage {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

/** The price of a model; unknown models are counted like Opus 5.5 (an estimate on the safe side). */
export const priceOf = (model: string): Price => PRICES[model.replace(/^anthropic\//, '').replace(/\./g, '-')] ?? PRICES['claude-opus-5-5'];

/** Dollars for the tokens of one request. */
export function costOf(model: string, u: Usage, price: Price = priceOf(model)): number {
  const m = 1_000_000;
  return (u.input * price.input + u.cacheWrite * price.input * 1.25 + u.cacheRead * price.cacheRead + u.output * price.output) / m;
}

/** "0,62 $", "< 0,01 $" */
export const dollars = (usd: number) => (usd > 0 && usd < 0.01 ? '< 0,01 $' : `${usd.toFixed(2).replace('.', ',')} $`);
