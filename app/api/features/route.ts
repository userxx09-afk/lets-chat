import { resolvePersona } from "@/lib/claude";
import { videoCallReady } from "@/lib/media";

export const runtime = "nodejs";

/** Tells the chat page whether a live video call is set up for this persona. */
export async function POST(req: Request) {
  const { persona } = (await req.json().catch(() => ({}))) as { persona?: unknown };
  const p = resolvePersona(persona);
  return Response.json({ videoCall: p ? videoCallReady(p) : false });
}
