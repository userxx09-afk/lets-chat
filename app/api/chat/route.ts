import type Anthropic from "@anthropic-ai/sdk";
import { client, MODEL, resolvePersona } from "@/lib/claude";
import { systemPromptFor } from "@/lib/personas";

export const runtime = "nodejs";

type InMsg = { role: "user" | "assistant"; text: string; image?: string };

const MAX_HISTORY = 40;
const MAX_TEXT = 2000;
const MAX_IMAGE_BYTES = 1_500_000; // base64 length of one webcam snapshot

export async function POST(req: Request) {
  let body: { persona?: unknown; messages?: InMsg[] };
  try {
    body = await req.json();
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const persona = resolvePersona(body.persona);
  if (!persona) return new Response("Unknown persona", { status: 400 });

  const raw = Array.isArray(body.messages) ? body.messages.slice(-MAX_HISTORY) : [];
  // Only the newest webcam snapshot is sent, to keep each turn fast and cheap.
  let lastImageIdx = -1;
  raw.forEach((m, i) => { if (m.role === "user" && typeof m.image === "string") lastImageIdx = i; });

  const messages: Anthropic.MessageParam[] = [];
  raw.forEach((m, i) => {
    const role = m.role === "assistant" ? "assistant" : "user";
    const text = String(m.text ?? "").slice(0, MAX_TEXT) || "(no message)";
    if (role === "user" && i === lastImageIdx && m.image && m.image.length < MAX_IMAGE_BYTES) {
      messages.push({
        role,
        content: [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: m.image } },
          { type: "text", text: `[Live snapshot from the visitor's camera]\n${text}` },
        ],
      });
    } else {
      const note = role === "user" && m.image ? "[earlier camera snapshot]\n" : "";
      messages.push({ role, content: note + text });
    }
  });
  if (messages.length === 0 || messages[0].role !== "user") {
    messages.unshift({ role: "user", content: "[The visitor just opened the chat]" });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        const s = client().beta.messages.stream({
          model: MODEL,
          // If the main model declines, the API retries on a fallback model automatically.
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          max_tokens: 4000,
          output_config: { effort: "low" }, // casual chat: fast replies
          system: [{ type: "text", text: systemPromptFor(persona), cache_control: { type: "ephemeral" } }],
          messages,
        });
        for await (const event of s) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await s.finalMessage();
        if (final.stop_reason === "refusal") {
          controller.enqueue(encoder.encode("Hmm, let's talk about something else. What's on your mind?"));
        }
      } catch (err) {
        console.error("chat error", err);
        controller.enqueue(encoder.encode("\n[Sorry, I lost my connection for a second. Try again?]"));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
