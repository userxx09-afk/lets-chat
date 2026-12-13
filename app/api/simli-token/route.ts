import { generateSimliSessionToken } from "simli-client";
import { resolvePersona } from "@/lib/claude";
import { faceFor } from "@/lib/media";

export const runtime = "nodejs";

/** Mints a short-lived Simli session token so the API key never reaches the browser. */
export async function POST(req: Request) {
  const { persona } = (await req.json().catch(() => ({}))) as { persona?: unknown };
  const p = resolvePersona(persona);
  const apiKey = process.env.SIMLI_API_KEY;
  const faceId = p ? faceFor(p) : "";
  if (!p || !apiKey || !faceId) return Response.json({ error: "Video call isn't set up for this person yet." }, { status: 400 });
  try {
    const token = await generateSimliSessionToken({
      apiKey,
      config: { faceId, handleSilence: true, maxSessionLength: 1800, maxIdleTime: 180 },
    });
    return Response.json({ token: token.session_token });
  } catch (err) {
    console.error("simli token error", err);
    return Response.json({ error: "Couldn't start the video call." }, { status: 502 });
  }
}
