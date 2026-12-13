"use client";
import { useEffect, useRef, useState } from "react";
import { LogLevel, SimliClient } from "simli-client";
import type { Persona } from "@/lib/personas";

export type AskFn = (text: string, opts: { image?: string; hidden?: boolean; onDelta?: (full: string) => void }) => Promise<string>;

type SpeechRec = {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null;
  start: () => void; stop: () => void; abort: () => void;
};

const CHUNK = 6000; // bytes of 16 kHz PCM16 per send, as Simli recommends

/** A live video call: Simli animates the persona's face, ElevenLabs gives the voice,
 *  Claude is the brain, and the visitor's webcam is shared as snapshots. */
export default function VideoCall({ persona, ask, onEnd }: { persona: Persona; ask: AskFn; onEnd: () => void }) {
  const avatarVideo = useRef<HTMLVideoElement>(null);
  const avatarAudio = useRef<HTMLAudioElement>(null);
  const selfVideo = useRef<HTMLVideoElement>(null);
  const simli = useRef<SimliClient | null>(null);
  const camStream = useRef<MediaStream | null>(null);
  const rec = useRef<SpeechRec | null>(null);
  const active = useRef(true);
  const thinking = useRef(false);
  const speaking = useRef(false);
  const ttsChain = useRef<Promise<void>>(Promise.resolve());

  const [status, setStatus] = useState("Connecting…");
  const [caption, setCaption] = useState("");
  const [heard, setHeard] = useState("");
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const micOnRef = useRef(true);
  const first = persona.name.split(" ")[0];

  function snapshot(): string | undefined {
    const v = selfVideo.current;
    if (!camStream.current || !v || !v.videoWidth) return undefined;
    const scale = Math.min(1, 768 / v.videoWidth);
    const c = document.createElement("canvas");
    c.width = Math.round(v.videoWidth * scale);
    c.height = Math.round(v.videoHeight * scale);
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.75).split(",")[1];
  }

  /** Fetch speech for one sentence right away, but feed it to the face in order. */
  function speakSentence(text: string) {
    const audio = fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ persona, text }),
    });
    ttsChain.current = ttsChain.current.then(async () => {
      const res = await audio;
      if (!res.ok || !res.body || !simli.current) return;
      const reader = res.body.getReader();
      let carry = new Uint8Array(0);
      for (;;) {
        const { done, value } = await reader.read();
        if (done || !active.current) break;
        const buf = new Uint8Array(carry.length + value.length);
        buf.set(carry);
        buf.set(value, carry.length);
        let off = 0;
        while (buf.length - off >= CHUNK) {
          simli.current?.sendAudioData(buf.slice(off, off + CHUNK));
          off += CHUNK;
        }
        // keep an even number of bytes per send (PCM16 = 2 bytes per sample)
        const rest = buf.length - off;
        const even = rest - (rest % 2);
        if (even > 0) simli.current?.sendAudioData(buf.slice(off, off + even));
        carry = buf.slice(off + even);
      }
    }).catch(() => {});
  }

  async function talk(text: string, hidden = false) {
    if (thinking.current) return;
    thinking.current = true;
    setStatus(`${first} is thinking…`);
    let spoken = 0;
    const flush = (full: string, final: boolean) => {
      const pending = full.slice(spoken);
      const re = /[^.!?…]*[.!?…]+["')\]]?(\s+|$)/g;
      let m: RegExpExecArray | null;
      let consumed = 0;
      while ((m = re.exec(pending)) && m[0].length > 0) {
        if (!final && m.index + m[0].length === pending.length && !/\s$/.test(m[0])) break;
        const s = m[0].trim();
        if (s) speakSentence(s);
        consumed = m.index + m[0].length;
      }
      if (final && pending.slice(consumed).trim()) {
        speakSentence(pending.slice(consumed).trim());
        consumed = pending.length;
      }
      spoken += consumed;
    };
    try {
      const full = await ask(text, {
        hidden,
        image: snapshot(),
        onDelta: (sofar) => { setCaption(sofar); flush(sofar, false); },
      });
      flush(full, true);
    } finally {
      thinking.current = false;
      setStatus("");
    }
  }

  function startListening() {
    const W = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Rec = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Rec) { setStatus("Voice input needs Chrome, Edge or Safari. You can still type below."); return; }
    const r = new Rec();
    r.lang = "en-US";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      if (!micOnRef.current || speaking.current || thinking.current) return; // don't hear our own avatar
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) {
          const said = res[0].transcript.trim();
          setHeard("");
          if (said) talk(said);
        } else interim += res[0].transcript;
      }
      setHeard(interim);
    };
    r.onerror = () => {};
    r.onend = () => { if (active.current) { try { r.start(); } catch { /* already running */ } } };
    rec.current = r;
    try { r.start(); } catch { /* ignore */ }
  }

  useEffect(() => {
    active.current = true;
    (async () => {
      try {
        // the visitor's camera (also lets the persona see them)
        try {
          const s = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
          camStream.current = s;
          if (selfVideo.current) selfVideo.current.srcObject = s;
        } catch { setCamOn(false); }

        const res = await fetch("/api/simli-token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ persona }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Couldn't start the call");
        if (!active.current || !avatarVideo.current || !avatarAudio.current) return;
        const client = new SimliClient(data.token, avatarVideo.current, avatarAudio.current, null, LogLevel.ERROR);
        client.on("speaking", () => { speaking.current = true; });
        client.on("silent", () => { speaking.current = false; });
        client.on("error", (d) => setStatus(`Call problem: ${d}`));
        simli.current = client;
        await client.start();
        if (!active.current) return;
        setStatus("");
        startListening();
        talk("[The visitor just started a video call with you]", true);
      } catch (err) {
        setStatus(err instanceof Error ? err.message : "Couldn't start the call");
      }
    })();
    return () => {
      active.current = false;
      rec.current?.abort();
      simli.current?.stop().catch(() => {});
      camStream.current?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggleMic() { micOnRef.current = !micOnRef.current; setMicOn(micOnRef.current); setHeard(""); }
  function toggleCam() {
    const track = camStream.current?.getVideoTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setCamOn(track.enabled);
  }
  function interrupt() { simli.current?.ClearBuffer(); ttsChain.current = Promise.resolve(); speaking.current = false; }

  return (
    <div className="call">
      <div className="stage">
        <video ref={avatarVideo} autoPlay playsInline className="avatar-video" />
        <audio ref={avatarAudio} autoPlay />
        <video ref={selfVideo} autoPlay playsInline muted className="self-video" style={{ opacity: camOn ? 1 : 0.15 }} />
        <div className="call-name">{persona.name} {persona.flag}</div>
        {status && <div className="call-status">{status}</div>}
        <div className="captions">
          {heard && <div className="heard">You: {heard}</div>}
          {caption && <div>{caption}</div>}
        </div>
      </div>
      <div className="call-controls">
        <button className={`btn ghost ${micOn ? "" : "on"}`} onClick={toggleMic}>{micOn ? "🎙️ Mute" : "🔇 Unmute"}</button>
        <button className={`btn ghost ${camOn ? "" : "on"}`} onClick={toggleCam}>{camOn ? "📷 Camera off" : "📷 Camera on"}</button>
        <button className="btn ghost" onClick={interrupt}>✋ Interrupt</button>
        <button className="btn ghost" onClick={() => talk("(I'm showing you something on my camera. What do you see?)")}>👀 Show {first}</button>
        <button className="btn" style={{ background: "#b91c1c" }} onClick={onEnd}>End call</button>
      </div>
    </div>
  );
}
