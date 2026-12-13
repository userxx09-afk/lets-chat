"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useRef, useState } from "react";
import Portrait from "@/components/Portrait";
import VideoCall from "@/components/VideoCall";
import { getPersona, type Persona } from "@/lib/personas";
import { loadCustom } from "@/lib/customStore";

type Msg = { role: "user" | "assistant"; text: string; image?: string; hidden?: boolean };

const OPENER = "[The visitor just opened the chat]";

// Minimal typing for the browser speech recognition API (Chrome, Edge, Safari).
type SpeechRec = {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null; onerror: (() => void) | null;
  start: () => void; stop: () => void;
};

export default function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [persona, setPersona] = useState<Persona | null | undefined>(undefined);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [camError, setCamError] = useState("");
  const [speakOn, setSpeakOn] = useState(false);
  const [listening, setListening] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [inCall, setInCall] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<SpeechRec | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const msgsRef = useRef<Msg[]>([]);
  useEffect(() => { msgsRef.current = msgs; }, [msgs]);

  useEffect(() => {
    setPersona(getPersona(id) ?? loadCustom().find((p) => p.id === id) ?? null);
  }, [id]);

  useEffect(() => {
    if (!persona) return;
    fetch("/api/features", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ persona }) })
      .then((r) => r.json()).then((d) => setVideoReady(Boolean(d.videoCall))).catch(() => {});
  }, [persona]);

  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), [msgs]);

  const speak = useCallback((text: string) => {
    if (!speakOn || !persona || typeof window === "undefined" || !window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const lang = persona.speechLang;
    u.voice = voices.find((v) => v.lang === lang) ?? voices.find((v) => v.lang.startsWith(lang.slice(0, 2))) ?? null;
    u.lang = u.voice?.lang ?? "en-US";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }, [speakOn, persona]);

  const snapshot = useCallback((): string | undefined => {
    const v = videoRef.current;
    if (!camOn || !v || !v.videoWidth) return undefined;
    const scale = Math.min(1, 768 / v.videoWidth);
    const c = document.createElement("canvas");
    c.width = Math.round(v.videoWidth * scale);
    c.height = Math.round(v.videoHeight * scale);
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.75).split(",")[1];
  }, [camOn]);

  const send = useCallback(async (
    text: string,
    opts: { hidden?: boolean; image?: string; onDelta?: (full: string) => void; silent?: boolean } = {},
  ): Promise<string> => {
    if (!persona) return "";
    const userMsg: Msg = { role: "user", text, image: opts.image, hidden: opts.hidden };
    const history: Msg[] = [...msgsRef.current, userMsg];
    msgsRef.current = [...history, { role: "assistant", text: "" }];
    setMsgs(msgsRef.current);
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ persona, messages: history.map(({ role, text, image }) => ({ role, text, image })) }),
      });
      if (!res.body) throw new Error("no body");
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let full = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        full += dec.decode(value, { stream: true });
        setMsgs((m) => [...m.slice(0, -1), { role: "assistant", text: full }]);
        opts.onDelta?.(full);
      }
      if (!opts.silent) speak(full);
      return full;
    } catch {
      setMsgs((m) => [...m.slice(0, -1), { role: "assistant", text: "[Couldn't reach the server. Try again?]" }]);
      return "";
    } finally {
      setBusy(false);
    }
  }, [persona, speak]);

  // The persona starts the conversation.
  useEffect(() => {
    if (persona && !started.current) {
      started.current = true;
      send(OPENER, { hidden: true });
    }
  }, [persona, send]);

  async function toggleCam() {
    if (camOn) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setCamOn(false);
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
      streamRef.current = s;
      setCamOn(true);
      setCamError("");
      setTimeout(() => { if (videoRef.current) videoRef.current.srcObject = s; }, 0);
    } catch {
      setCamError("Camera permission was denied or no camera was found.");
    }
  }
  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  function toggleMic() {
    const W = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Rec = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Rec) { alertless("Voice input works in Chrome, Edge, and Safari."); return; }
    if (listening) { recRef.current?.stop(); return; }
    const r = new Rec();
    r.lang = "en-US";
    r.interimResults = true;
    r.continuous = false;
    let finalText = "";
    r.onresult = (e) => {
      let interim = "";
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText = res[0].transcript; else interim += res[0].transcript;
      }
      setInput(finalText || interim);
    };
    r.onend = () => {
      setListening(false);
      if (finalText.trim()) { setInput(""); send(finalText.trim(), { image: snapshot() }); }
    };
    r.onerror = () => setListening(false);
    recRef.current = r;
    setListening(true);
    setSpeakOn(true); // if you talk, they talk back
    r.start();
  }
  function alertless(msg: string) { setCamError(msg); }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = input.trim();
    if (!t || busy) return;
    setInput("");
    send(t, { image: snapshot() });
  }

  if (persona === undefined) return null;
  if (persona === null)
    return (
      <main className="wrap">
        <p>We couldn't find that person. <Link href="/" style={{ color: "var(--accent)" }}>Back to everyone</Link></p>
      </main>
    );

  return (
    <main className="chat">
      <header>
        <Link href="/" aria-label="Back" style={{ fontSize: 22 }}>←</Link>
        <div className="avatar"><Portrait persona={persona} /></div>
        <div className="who">
          <b>{persona.name} {persona.flag}</b>
          <span>{persona.tagline} · {persona.location}</span>
        </div>
      </header>

      {inCall && (
        <VideoCall
          persona={persona}
          ask={(text, o) => send(text, { ...o, silent: true })}
          onEnd={() => setInCall(false)}
        />
      )}

      <div className="msgs" style={inCall ? { maxHeight: "22vh" } : undefined}>
        {msgs.filter((m) => !m.hidden).map((m, i) => (
          <div key={i} className={`bubble ${m.role === "user" ? "me" : "them"}`}>
            {m.image && <img src={`data:image/jpeg;base64,${m.image}`} alt="Camera snapshot" />}
            {m.text || <span className="typing">{persona.name.split(" ")[0]} is typing…</span>}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {camOn && !inCall && (
        <div className="cam">
          <small>{persona.name.split(" ")[0]} can see this</small>
          <video ref={videoRef} autoPlay playsInline muted />
        </div>
      )}

      <div className="composer">
        <div className="tools">
          {videoReady && !inCall && (
            <button type="button" className="btn" onClick={() => {
              streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; setCamOn(false);
              window.speechSynthesis?.cancel(); setSpeakOn(false); setInCall(true);
            }}>
              📹 Video call {persona.name.split(" ")[0]}
            </button>
          )}
          {!inCall && <>
          <button type="button" className={`btn ghost ${camOn ? "on" : ""}`} onClick={toggleCam}>
            {camOn ? "📷 Camera on" : "📷 Turn on camera"}
          </button>
          {camOn && (
            <button type="button" className="btn ghost" disabled={busy}
              onClick={() => send("(I'm showing you something on my camera. What do you see?)", { image: snapshot() })}>
              👀 Show {persona.name.split(" ")[0]}
            </button>
          )}
          <button type="button" className={`btn ghost ${listening ? "on" : ""}`} onClick={toggleMic} disabled={busy && !listening}>
            {listening ? "🎙️ Listening… tap to stop" : "🎙️ Talk"}
          </button>
          <button type="button" className={`btn ghost ${speakOn ? "on" : ""}`}
            onClick={() => { if (speakOn) window.speechSynthesis?.cancel(); setSpeakOn(!speakOn); }}>
            {speakOn ? "🔊 Voice on" : "🔈 Voice off"}
          </button>
          </>}
        </div>
        {camError && <div className="error">{camError}</div>}
        <form onSubmit={submit}>
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={`Message ${persona.name.split(" ")[0]}…`} />
          <button className="btn" disabled={busy || !input.trim()}>Send</button>
        </form>
      </div>
    </main>
  );
}
