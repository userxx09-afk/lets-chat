import type { Persona } from "./personas";

const env = (k: string) => (process.env[k] || "").trim();
const envFor = (prefix: string, p: Persona) => env(`${prefix}_${p.id.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`);

/** Face to animate: persona's own, then SIMLI_FACE_<ID>, then the default. */
export function faceFor(p: Persona): string {
  return p.simliFaceId || envFor("SIMLI_FACE", p) || env("SIMLI_DEFAULT_FACE");
}

/** Voice to speak with: persona's own, then ELEVENLABS_VOICE_<ID>, then the default. */
export function voiceFor(p: Persona): string {
  return p.voiceId || envFor("ELEVENLABS_VOICE", p) || env("ELEVENLABS_DEFAULT_VOICE");
}

export function videoCallReady(p: Persona): boolean {
  return Boolean(env("SIMLI_API_KEY") && env("ELEVENLABS_API_KEY") && faceFor(p) && voiceFor(p));
}
