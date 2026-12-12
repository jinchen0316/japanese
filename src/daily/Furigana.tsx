const KANJI = /[一-鿿々〆ヶ]/
const MARKUP = /([一-鿿々〆ヶ]+)\[([^\]]+)\]/g

/** 句子：「水[みず]をください」→ 漢字上方顯示讀音 */
export function RubyText({ text, show = true }: { text: string; show?: boolean }) {
  const parts: React.ReactNode[] = []
  let last = 0
  for (const m of text.matchAll(MARKUP)) {
    parts.push(text.slice(last, m.index))
    parts.push(
      <ruby key={m.index}>
        {m[1]}
        <rt className={show ? "" : "invisible"}>{m[2]}</rt>
      </ruby>
    )
    last = m.index! + m[0].length
  }
  parts.push(text.slice(last))
  return <>{parts}</>
}

/** 單字：用單字和讀音對齊出每段漢字的讀音，例如 朝ご飯＋あさごはん → 朝[あさ]ご飯[はん] */
export function toMarkup(word: string, reading: string): string {
  if (word.startsWith("～")) return "～" + toMarkup(word.slice(1), reading)
  if (!KANJI.test(word)) return word
  const segs = word.match(/[一-鿿々〆ヶ]+|[^一-鿿々〆ヶ]+/g)!
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const re = new RegExp("^" + segs.map((s) => (KANJI.test(s) ? "(.+?)" : esc(s))).join("") + "$")
  const m = reading.match(re)
  if (!m) return `${word}[${reading}]`
  let i = 1
  return segs.map((s) => (KANJI.test(s) ? `${s}[${m[i++]}]` : s)).join("")
}

export function RubyWord({ word, reading, show = true }: { word: string; reading: string; show?: boolean }) {
  return <RubyText text={toMarkup(word, reading)} show={show} />
}

/** 給語音用：去掉標注，只留讀音 */
export function plainReading(text: string) {
  return text.replace(MARKUP, "$2")
}
