"use client";
import type { Persona } from "./personas";

const KEY = "letschat.customPersonas";

export function loadCustom(): Persona[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]") as Persona[];
  } catch {
    return [];
  }
}

export function saveCustom(p: Persona) {
  const list = loadCustom().filter((x) => x.id !== p.id);
  list.unshift(p);
  localStorage.setItem(KEY, JSON.stringify(list.slice(0, 12)));
}
