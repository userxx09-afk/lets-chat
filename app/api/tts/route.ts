import { resolvePersona } from "@/lib/claude";
import { voiceFor } from "@/lib/media";

export const runtime = "nodejs";

/** Turns one sentence into speech: raw 16 kHz mono PCM16, the format Simli lip-syncs to. */
export async function POST(req: Request) {
  const { persona, text } = (await req.json().catch(() => ({}))) as { persona?: unknown; text?: string };
  const p = resolvePersona(persona);
  const key = process.env.ELEVENLABS_API_KEY;
  const say = String(text ?? "").trim().slice(0, 1000);
  const voice = p ? voiceFor(p) : "";
  if (!p || !key || !voice || !say) return new Response("Voice isn't set up", { status: 400 });

  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}/stream?output_format=pcm_16000`,
    {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ text: say, model_id: process.env.ELEVENLABS_MODEL || "eleven_flash_v2_5" }),
    },
  );
  if (!res.ok || !res.body) {
    console.error("tts error", res.status, await res.text().catch(() => ""));
    return new Response("Voice error", { status: 502 });
  }
  return new Response(res.body, { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" } });
}
