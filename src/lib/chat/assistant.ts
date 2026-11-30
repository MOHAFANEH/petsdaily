import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CHAT_SYSTEM_PROMPT } from "@/lib/chat/system-prompt";
import { productsForSlugs, searchProductsForChat } from "@/lib/chat/products";
import type { ChatProduct } from "@/lib/chat/shared";

// Server-side only: the key comes from ANTHROPIC_API_KEY and never reaches
// the browser (this module is "server-only" and is only imported by
// /api/chat).
// Sonnet 5.5: replies arrive several times sooner than on Opus 5.5, at half
// the price, which suits short shop-assistant answers.
export const CHAT_MODEL = "claude-sonnet-5-5";

// Chat replies are short and latency-sensitive, so effort stays low and
// max_tokens is capped well under the model's maximum as a cost ceiling.
// Thinking is always on for this model (adaptive); its tokens count
// against max_tokens, hence the headroom over the visible reply length.
const MAX_TOKENS = 8000;
const MAX_TOOL_ROUNDS = 4;

// Server-side fallback: if a safety classifier declines a turn on the main
// model, the API retries it on a fallback model inside the same call, so a
// legitimate pet-health question doesn't dead-end.
const BETAS: Anthropic.Beta.AnthropicBeta[] = ["server-side-fallback-2026-07-01"];

export function isAssistantConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

const SEARCH_TOOL = "search_products";
const RECOMMEND_TOOL = "recommend_products";

// Order and content are fixed so the tools + system prefix caches.
const TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: SEARCH_TOOL,
    description:
      "Search the PetsDaily catalog. Returns only products that are currently listed and in stock, with prices in JOD. Use English or Arabic keywords (e.g. 'cat food kitten', 'شامبو كلاب'). Optionally restrict to a category slug. Returns an empty list when nothing matches.",
    eager_input_streaming: true,
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Keywords describing what the pet needs." },
        category: {
          type: "string",
          description: "Optional category slug to filter by, as listed in a previous search result.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: RECOMMEND_TOOL,
    description:
      "Show product cards to the customer. Pass slugs exactly as returned by search_products in this conversation (max 3). Slugs that are unknown or out of stock are dropped, and the tool result tells you which were shown.",
    eager_input_streaming: true,
    input_schema: {
      type: "object",
      properties: {
        slugs: { type: "array", items: { type: "string" }, maxItems: 3 },
      },
      required: ["slugs"],
    },
  },
];

type ToolOutcome = { content: string; isError?: boolean; products?: ChatProduct[] };

// Eager input streaming means the API no longer validates tool input, so
// every input is checked here before it touches the database.
async function runTool(
  supabase: SupabaseClient,
  block: Anthropic.Beta.BetaToolUseBlock
): Promise<ToolOutcome> {
  const input = block.input as Record<string, unknown> | null;

  if (block.name === SEARCH_TOOL) {
    const query = input?.query;
    const category = input?.category;
    if (typeof query !== "string" || (category !== undefined && typeof category !== "string")) {
      return { content: JSON.stringify({ INVALID_JSON: JSON.stringify(block.input) }), isError: true };
    }
    const { results, categories } = await searchProductsForChat(
      supabase,
      query.slice(0, 200),
      category ? category.slice(0, 60) : null
    );
    return { content: JSON.stringify({ results, available_categories: categories }) };
  }

  if (block.name === RECOMMEND_TOOL) {
    const slugs = input?.slugs;
    if (!Array.isArray(slugs) || !slugs.every((s) => typeof s === "string")) {
      return { content: JSON.stringify({ INVALID_JSON: JSON.stringify(block.input) }), isError: true };
    }
    const products = await productsForSlugs(supabase, (slugs as string[]).slice(0, 3));
    return {
      content: JSON.stringify({
        shown: products.map((p) => p.slug),
        dropped: (slugs as string[]).filter((s) => !products.some((p) => p.slug === s)),
      }),
      products,
    };
  }

  return { content: `Unknown tool: ${block.name}`, isError: true };
}

export type AssistantEvent =
  | { type: "text"; text: string }
  | { type: "reset"; text: string }
  | { type: "products"; products: ChatProduct[] };

// Tokens one assistant reply used, summed over its tool rounds. Filled in
// by runAssistantTurn as each round finishes, into an object the caller
// owns, so usage from completed rounds is still recorded if a later round
// throws.
export interface ChatUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

export function emptyUsage(): ChatUsage {
  return { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
}

function addUsage(total: ChatUsage, usage: Anthropic.Beta.BetaUsage): void {
  total.inputTokens += usage.input_tokens;
  total.outputTokens += usage.output_tokens;
  total.cacheReadTokens += usage.cache_read_input_tokens ?? 0;
  total.cacheWriteTokens += usage.cache_creation_input_tokens ?? 0;
}

export interface AssistantResult {
  text: string;
  productSlugs: string[];
  // false when the reply was cut short (refusal, truncation, tool loop cap):
  // the caller still saves whatever text was produced.
  complete: boolean;
}

// Runs one assistant turn, including any product-search tool rounds,
// streaming text and product cards to `emit` as they arrive.
export async function runAssistantTurn(
  supabase: SupabaseClient,
  history: Anthropic.Beta.BetaMessageParam[],
  emit: (event: AssistantEvent) => void,
  signal: AbortSignal,
  usage: ChatUsage
): Promise<AssistantResult> {
  const client = new Anthropic();
  const messages = [...history];
  let text = "";
  const productSlugs: string[] = [];
  let jsonRetries = 0;

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const stream = client.beta.messages.stream(
      {
        model: CHAT_MODEL,
        max_tokens: MAX_TOKENS,
        betas: BETAS,
        fallbacks: "default",
        output_config: { effort: "low" },
        // Prompt caching: a breakpoint after tools+system (stable across
        // every conversation) plus automatic caching of the growing history.
        cache_control: { type: "ephemeral" },
        system: [{ type: "text", text: CHAT_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
        tools: TOOLS,
        messages,
      },
      { signal }
    );

    // Text streams live, but text written in a round that ends in a tool
    // call is the model's working note before searching ("No wet food, try
    // again in Arabic"), not the answer: it's dropped once the tool call
    // shows up, and the client is told to rewind to the text before it.
    const textBeforeRound = text;
    stream.on("text", (delta) => {
      text += delta;
      emit({ type: "text", text: delta });
    });

    let message: Anthropic.Beta.BetaMessage;
    try {
      message = await stream.finalMessage();
      jsonRetries = 0;
      addUsage(usage, message.usage);
    } catch (error) {
      // Re-issue only for unparseable tool input or a dropped connection;
      // real API errors (auth, rate limit, overload) go to the caller.
      if (error instanceof Anthropic.APIError || signal.aborted || jsonRetries++ >= 1) throw error;
      continue;
    }

    if (message.stop_reason === "refusal") {
      console.warn("[chat] reply refused", { category: message.stop_details?.category ?? null, round });
      return { text, productSlugs, complete: false };
    }

    const toolUses = message.content.filter(
      (b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use"
    );
    if (toolUses.length === 0) {
      if (!text) {
        console.warn("[chat] reply ended with no text", {
          stopReason: message.stop_reason,
          blocks: message.content.map((block) => block.type),
          round,
        });
      }
      return { text, productSlugs, complete: message.stop_reason === "end_turn" };
    }
    // A tool input cut off at max_tokens can still look valid; don't run it.
    if (message.stop_reason === "max_tokens") return { text, productSlugs, complete: false };

    if (text !== textBeforeRound) {
      text = textBeforeRound;
      emit({ type: "reset", text });
    }

    messages.push({ role: "assistant", content: message.content });
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const block of toolUses) {
      const outcome = await runTool(supabase, block);
      if (outcome.products?.length) {
        for (const product of outcome.products) {
          if (!productSlugs.includes(product.slug)) productSlugs.push(product.slug);
        }
        emit({ type: "products", products: outcome.products });
      }
      results.push({
        type: "tool_result",
        tool_use_id: block.id,
        content: outcome.content,
        ...(outcome.isError ? { is_error: true } : {}),
      });
    }
    messages.push({ role: "user", content: results });
  }

  return { text, productSlugs, complete: false };
}
