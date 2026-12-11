// Server-only helpers for the API routes that call Claude.
// Never import this from a client component: it uses the secret API key.
import Anthropic from "@anthropic-ai/sdk";

const MODEL = "claude-opus-5-5";

export const fail = (status, error) => Response.json({ error }, { status });

export const isClaudeConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);

// Sends one user message and returns the reply as JSON that matches `schema`.
export async function askClaude(content, schema) {
  const client = new Anthropic({ timeout: 50_000, maxRetries: 1 });
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    // If the model's safety filter declines by mistake, another model answers.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema } },
    messages: [{ role: "user", content }],
  });
  if (response.stop_reason !== "end_turn") {
    throw new Error(`Claude stopped early: ${response.stop_reason}`);
  }
  return JSON.parse(response.content.filter((b) => b.type === "text").map((b) => b.text).join(""));
}

// Turns an error from askClaude into a message the user can act on.
export function claudeError(error, { unavailable, busy, failed }) {
  if (error instanceof Anthropic.AuthenticationError) {
    console.error("Claude request failed: the API key was rejected");
    return fail(503, unavailable);
  }
  if (error instanceof Anthropic.RateLimitError) return fail(429, busy);
  if (error instanceof Anthropic.APIError) {
    console.error("Claude request failed:", error.status, error.message);
  } else {
    console.error("Claude request failed:", error);
  }
  return fail(502, failed);
}

// Basic guard so one visitor can't use up the API credit. It's kept in memory,
// so it resets when the server restarts.
const WINDOW_MS = 10 * 60 * 1000;

export function createLimiter(max) {
  const seen = new Map();
  return (request) => {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
    const now = Date.now();
    for (const [key, times] of seen) {
      if (now - times[times.length - 1] > WINDOW_MS) seen.delete(key);
    }
    const recent = (seen.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
    if (recent.length >= max) return true;
    seen.set(ip, [...recent, now]);
    return false;
  };
}
