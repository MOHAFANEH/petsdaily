import "server-only";

// Claude Sonnet 5.5 list prices, USD per million tokens (Anthropic API,
// checked 2026-11-30). Cache writes use the 5-minute rate (1.25x input).
// Update these if the model or prices change; they only feed the admin
// panel's estimates; nothing is billed from here.
const USD_PER_MILLION = {
  input: 2,
  output: 10,
  cacheRead: 0.1,
  cacheWrite: 2.5,
};

export interface TokenTotals {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

export function estimateCostUsd(tokens: TokenTotals): number {
  return (
    (tokens.inputTokens * USD_PER_MILLION.input +
      tokens.outputTokens * USD_PER_MILLION.output +
      tokens.cacheReadTokens * USD_PER_MILLION.cacheRead +
      tokens.cacheWriteTokens * USD_PER_MILLION.cacheWrite) /
    1_000_000
  );
}

export function totalTokens(tokens: TokenTotals): number {
  return tokens.inputTokens + tokens.outputTokens + tokens.cacheReadTokens + tokens.cacheWriteTokens;
}

export function formatUsd(amount: number): string {
  return amount < 0.01 && amount > 0 ? "< $0.01" : `$${amount.toFixed(2)}`;
}

export function formatTokens(count: number): string {
  return count.toLocaleString("en-US");
}

// Row shapes returned by the chat_conversation_stats view and the
// chat_usage_since function (supabase/schema.sql).
export function tokensFromRow(row: {
  input_tokens: number | string;
  output_tokens: number | string;
  cache_read_tokens: number | string;
  cache_write_tokens: number | string;
}): TokenTotals {
  return {
    inputTokens: Number(row.input_tokens),
    outputTokens: Number(row.output_tokens),
    cacheReadTokens: Number(row.cache_read_tokens),
    cacheWriteTokens: Number(row.cache_write_tokens),
  };
}
