import { client, MODEL } from "@/lib/claude";
import { PERSONAS, type Persona } from "@/lib/personas";

export const runtime = "nodejs";

const HAIR = ["short", "long", "bun", "curly", "bald", "wavy", "braids", "headscarf"];
const hex = { type: "string", description: "hex color like #a8724a" };

const schema = {
  type: "object",
  additionalProperties: false,
  required: ["existing_id", "reason", "new_persona"],
  properties: {
    existing_id: {
      type: "string",
      description: "id of an existing persona that is a strong fit, or empty string if a new persona should be created",
    },
    reason: { type: "string", description: "one friendly sentence to the visitor on why this person fits" },
    new_persona: {
      type: "object",
      additionalProperties: false,
      required: ["name", "age", "location", "flag", "tagline", "bio", "personality", "speechLang", "look"],
      properties: {
        name: { type: "string" },
        age: { type: "integer" },
        location: { type: "string" },
        flag: { type: "string", description: "flag emoji" },
        tagline: { type: "string", description: "3-6 word role" },
        bio: { type: "string", description: "2 sentences, vivid, shown under the photo" },
        personality: { type: "string", description: "how they talk and what they care about" },
        speechLang: { type: "string", description: "BCP-47 tag for text-to-speech, e.g. en-GB" },
        look: {
          type: "object",
          additionalProperties: false,
          required: ["skin", "hair", "hairStyle", "shirt", "glasses", "beard", "gray"],
          properties: {
            skin: hex,
            hair: hex,
            hairStyle: { type: "string", enum: HAIR },
            shirt: hex,
            glasses: { type: "boolean" },
            beard: { type: "boolean" },
            gray: { type: "boolean", description: "true for older people" },
          },
        },
      },
    },
  },
} as const;

export async function POST(req: Request) {
  const { description } = (await req.json().catch(() => ({}))) as { description?: string };
  const want = String(description ?? "").trim().slice(0, 1500);
  if (!want) return Response.json({ error: "Please describe who you'd like to talk to." }, { status: 400 });

  const roster = PERSONAS.map((p) => `- ${p.id}: ${p.name}, ${p.age}, ${p.location}. ${p.tagline}. ${p.personality}`).join("\n");

  try {
    const res = await client().beta.messages.create({
      model: MODEL,
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema } },
      system:
        "You match website visitors with an AI conversation persona. Pick an existing persona only if it is a genuinely strong fit for what the visitor asked for. Otherwise invent a new, specific, believable fictional adult (never a real or famous person) who fits the request, with a distinctive voice. Always fill new_persona (it is ignored when existing_id is set). Keep everything appropriate for a general audience.",
      messages: [{ role: "user", content: `Existing personas:\n${roster}\n\nThe visitor wrote:\n"""${want}"""` }],
    });
    const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const out = JSON.parse(text) as { existing_id: string; reason: string; new_persona: Omit<Persona, "id"> };
    const existing = PERSONAS.find((p) => p.id === out.existing_id);
    if (existing) return Response.json({ persona: existing, reason: out.reason });
    const persona: Persona = {
      ...out.new_persona,
      id: `custom-${Date.now().toString(36)}`,
      custom: true,
    };
    return Response.json({ persona, reason: out.reason });
  } catch (err) {
    console.error("match error", err);
    return Response.json({ error: "Couldn't find a match right now. Please try again." }, { status: 500 });
  }
}
