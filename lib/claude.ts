import Anthropic from "@anthropic-ai/sdk";
import { getPersona, type Persona } from "./personas";

export const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";

let _client: Anthropic | null = null;
export function client(): Anthropic {
  if (!_client) _client = new Anthropic();
  return _client;
}

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");

/** Built-in personas are looked up by id on the server. Custom personas (made by the
 *  matcher) come from the browser, so every field is trimmed to a safe length. */
export function resolvePersona(input: unknown): Persona | null {
  if (!input || typeof input !== "object") return null;
  const p = input as Record<string, unknown>;
  const builtIn = typeof p.id === "string" ? getPersona(p.id) : undefined;
  if (builtIn) return builtIn;
  if (!p.custom) return null;
  const look = (p.look ?? {}) as Persona["look"];
  return {
    id: clip(p.id, 60),
    name: clip(p.name, 60) || "Someone new",
    age: Math.max(18, Math.min(110, Number(p.age) || 35)),
    location: clip(p.location, 80),
    flag: clip(p.flag, 8),
    tagline: clip(p.tagline, 120),
    bio: clip(p.bio, 500),
    personality: clip(p.personality, 600),
    speechLang: clip(p.speechLang, 10) || "en-US",
    look,
    custom: true,
  };
}
