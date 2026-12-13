"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Portrait from "@/components/Portrait";
import { PERSONAS, type Persona } from "@/lib/personas";
import { loadCustom, saveCustom } from "@/lib/customStore";

const EXAMPLES = [
  "A grandmother who has lived through a lot and gives honest advice",
  "Someone who works on a farm in New Zealand and loves the outdoors",
  "A jazz musician from New Orleans who can talk about the history of music",
];

function Card({ p }: { p: Persona }) {
  return (
    <Link href={`/chat/${p.id}`} className="card">
      <Portrait persona={p} />
      <div className="info">
        <div className="name">{p.name}</div>
        <div className="meta">
          {p.flag} {p.age} · {p.location}
        </div>
        <div className="tag">{p.tagline}</div>
        <div className="bio">{p.bio}</div>
        <div className="cta">Start chatting →</div>
      </div>
    </Link>
  );
}

export default function Home() {
  const router = useRouter();
  const [custom, setCustom] = useState<Persona[]>([]);
  const [want, setWant] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => setCustom(loadCustom()), []);

  async function findMatch(e: React.FormEvent) {
    e.preventDefault();
    if (!want.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: want }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong");
      const p = data.persona as Persona;
      if (p.custom) saveCustom(p);
      router.push(`/chat/${p.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setBusy(false);
    }
  }

  return (
    <main className="wrap">
      <section className="hero">
        <div className="brand">Let&apos;s Chat</div>
        <h1>Talk with people from everywhere.</h1>
        <p>Pick someone below to start a conversation, or describe the kind of person you'd like to meet and we'll find them for you.</p>
      </section>

      <form className="matcher" onSubmit={findMatch}>
        <label htmlFor="want">Who would you like to talk to?</label>
        <textarea
          id="want"
          value={want}
          onChange={(e) => setWant(e.target.value)}
          placeholder="e.g. Someone who grew up in a small fishing village and can tell me what life was like..."
        />
        <div className="row">
          <button className="btn" disabled={busy || !want.trim()}>
            {busy ? "Finding someone…" : "Find my person"}
          </button>
          {EXAMPLES.map((ex) => (
            <button type="button" key={ex} className="btn ghost" style={{ fontSize: 13, padding: "6px 12px" }} onClick={() => setWant(ex)}>
              {ex.length > 40 ? ex.slice(0, 38) + "…" : ex}
            </button>
          ))}
        </div>
        {error && <div className="error">{error}</div>}
      </form>

      {custom.length > 0 && (
        <>
          <h2 className="section-title">People you've met</h2>
          <div className="grid" style={{ marginBottom: 36 }}>
            {custom.map((p) => <Card key={p.id} p={p} />)}
          </div>
        </>
      )}

      <h2 className="section-title">Say hello</h2>
      <div className="grid">
        {PERSONAS.map((p) => <Card key={p.id} p={p} />)}
      </div>
    </main>
  );
}
