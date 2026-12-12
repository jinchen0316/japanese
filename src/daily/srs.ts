import { SONG_WORDS } from "@/songs/data"

import deckData from "./deck.json"

/** 每日單字庫的一個單字（src/daily/deck.json 的一行） */
export type DeckWord = {
  id: string
  w: string // 單字（漢字寫法）
  r: string // 讀音（假名）
  m: string // 中文意思
  pos: string // 詞性
  ex: string // 例句，漢字後面用 [讀音] 標注，例如 水[みず]をください。
  exm: string // 例句中文
  lv: string // 程度，例如 N5
}

/** 一個單字的複習狀態 */
export type Card = {
  due: string // 下次複習日期 YYYY-MM-DD
  ivl: number // 目前間隔（天）
  ease: number // 難易係數，越大間隔拉得越快
  reps: number // 連續答對次數
  lapses: number // 忘記次數
  first: string // 第一次學的日期
}

export type DayLog = { rev: number; new: number; right: number; total: number; done?: boolean }

export type Settings = { newPerDay: number; furigana: boolean }
export const DEFAULT_SETTINGS: Settings = { newPerDay: 6, furigana: true }

export type Grade = "again" | "hard" | "good"

export const DECK = deckData as DeckWord[]
/** 所有可複習的字：每日單字庫 + 歌曲單字 */
export const BY_ID = new Map([...DECK, ...SONG_WORDS].map((w) => [w.id, w]))
export const DECK_IDS = new Set(DECK.map((w) => w.id))
const DECK_BY_WORD = new Map(DECK.map((w) => [`${w.w}|${w.r}`, w.id]))
/** 歌曲單字如果單字庫裡已經有同一個字，就共用單字庫那張卡，不會重複背 */
export const cardId = (w: DeckWord) => DECK_BY_WORD.get(`${w.w}|${w.r}`) ?? w.id

/** 本地日期 YYYY-MM-DD（不用 toISOString，避免時區跑掉） */
export function today(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
export function addDays(day: string, n: number) {
  const [y, m, d] = day.split("-").map(Number)
  return today(new Date(y, m - 1, d + n))
}

/** 評分後的新狀態（簡化版 SM-2） */
export function grade(c: Card, g: Grade, day = today()): Card {
  let { ivl, ease, reps, lapses } = c
  if (g === "again") {
    lapses++
    reps = 0
    ease = Math.max(1.3, ease - 0.2)
    ivl = 1
  } else if (g === "hard") {
    ease = Math.max(1.3, ease - 0.15)
    ivl = Math.max(1, Math.round(ivl * 1.2))
  } else {
    ivl = reps === 0 ? 1 : reps === 1 ? 3 : Math.max(ivl + 1, Math.round(ivl * ease))
    reps++
  }
  return { ...c, ivl, ease, reps, lapses, due: addDays(day, ivl) }
}

/** 按鈕上顯示的「下次什麼時候」 */
export function nextLabel(c: Card, g: Grade) {
  const n = grade(c, g).ivl
  return n === 1 ? "明天" : n < 30 ? `${n} 天後` : `${Math.round(n / 30)} 個月後`
}

/** 剛學完的新字：測驗後明天第一次複習 */
export function newCard(day: string, missed: boolean): Card {
  return { due: addDays(day, 1), ivl: 1, ease: missed ? 2.3 : 2.5, reps: 1, lapses: 0, first: day }
}

export const MAX_REVIEWS = 50

/** 今天的新字數：複習太多時自動減少，避免越積越多 */
export function newQuota(settings: Settings, dueCount: number, learnedToday: number) {
  let n = settings.newPerDay
  if (dueCount > 50) n = 0
  else if (dueCount > 30) n = Math.floor(n / 2)
  return Math.max(0, n - learnedToday)
}

/** 連續學習天數：今天完成就從今天算起，否則從昨天 */
export function streak(history: Record<string, DayLog>, day = today()) {
  let d = history[day]?.done ? day : addDays(day, -1)
  let n = 0
  while (history[d]?.done) {
    n++
    d = addDays(d, -1)
  }
  return n
}
