import { useEffect, useState } from "react"

// localStorage 鍵名沿用舊版（jp_ 開頭），舊進度可以直接讀到
export const store = {
  get<T>(k: string, d: T): T {
    try {
      const v = localStorage.getItem("jp_" + k)
      return v == null ? d : (JSON.parse(v) as T)
    } catch {
      return d
    }
  },
  set(k: string, v: unknown) {
    try {
      localStorage.setItem("jp_" + k, JSON.stringify(v))
    } catch {
      /* 無法儲存時忽略 */
    }
  },
  /** 所有 jp_ 開頭的資料（不含 jp_ 前綴） */
  all(): Record<string, unknown> {
    const out: Record<string, unknown> = {}
    try {
      for (const k of Object.keys(localStorage)) {
        if (!k.startsWith("jp_")) continue
        try {
          out[k.slice(3)] = JSON.parse(localStorage.getItem(k) ?? "null")
        } catch {
          /* 跳過壞掉的資料 */
        }
      }
    } catch {
      /* ignore */
    }
    return out
  },
  clear() {
    try {
      Object.keys(localStorage).filter((k) => k.startsWith("jp_")).forEach((k) => localStorage.removeItem(k))
    } catch {
      /* ignore */
    }
  },
}

// 同一個 key 可能被好幾個元件同時使用（例如每日學習和日文歌都會改複習紀錄），
// 一個元件寫入時通知其他元件同步，避免互相覆蓋
const listeners = new Map<string, Set<(v: unknown) => void>>()
const lastWritten = new Map<string, string>()

export function useStored<T>(key: string, init: T) {
  const [v, setV] = useState<T>(() => store.get(key, init))
  useEffect(() => {
    const l = (x: unknown) => setV(x as T)
    if (!listeners.has(key)) listeners.set(key, new Set())
    listeners.get(key)!.add(l)
    return () => {
      listeners.get(key)!.delete(l)
    }
  }, [key])
  useEffect(() => {
    const json = JSON.stringify(v)
    if (lastWritten.get(key) === json) return
    lastWritten.set(key, json)
    store.set(key, v)
    listeners.get(key)?.forEach((l) => l(v))
  }, [key, v])
  return [v, setV] as const
}

export const shuffle = <T,>(a: T[]): T[] => {
  const b = a.slice()
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}
export const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)]

// 日文發音（瀏覽器內建語音）
let jaVoice: SpeechSynthesisVoice | null = null
function loadVoice() {
  const vs = speechSynthesis.getVoices()
  jaVoice = vs.find((v) => v.lang === "ja-JP") || vs.find((v) => v.lang.startsWith("ja")) || null
}
if (typeof window !== "undefined" && "speechSynthesis" in window) {
  loadVoice()
  speechSynthesis.onvoiceschanged = loadVoice
}
export function speak(text: string, rate = 0.85) {
  if (!("speechSynthesis" in window)) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = "ja-JP"
  u.rate = rate
  if (jaVoice) u.voice = jaVoice
  speechSynthesis.speak(u)
}

export const categories = (list: { cat: string }[]) => [...new Set(list.map((x) => x.cat))]
