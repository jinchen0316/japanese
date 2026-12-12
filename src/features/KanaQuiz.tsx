import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ArrowRight } from "lucide-react"

import { AnswerButton, Feedback, Options, SwitchField, Toolbar } from "@/components/controls"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { KANA_BASIC, KANA_DAKUTEN, type Kana } from "@/data"
import { pick, shuffle, speak, useStored } from "@/lib/learn"

const flat = (rows: (Kana | null)[][]) => rows.flat().filter(Boolean) as Kana[]
// 接受常見替代拼法
const ALT: Record<string, string[]> = {
  shi: ["si"], chi: ["ti"], tsu: ["tu"], fu: ["hu"], ji: ["zi", "di"], zu: ["du"], wo: ["o"], n: ["nn"],
}

type Q = { item: Kana; char: string; options: string[] }

export function KanaQuiz() {
  const [script, setScript] = useState<"0" | "1" | "mix">("0")
  const [mode, setMode] = useState<"choice" | "type">("choice")
  const [dakuten, setDakuten] = useState(false)
  const [miss, setMiss] = useStored<Record<string, number>>("kanaMiss", {})
  const [score, setScore] = useState({ right: 0, total: 0 })
  const [q, setQ] = useState<Q | null>(null)
  const [answer, setAnswer] = useState<string | null>(null)
  const [typed, setTyped] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)

  const pool = useMemo(() => flat(KANA_BASIC).concat(dakuten ? flat(KANA_DAKUTEN) : []), [dakuten])

  const next = useCallback(() => {
    setQ((prev) => {
      // 錯過的字比較容易再出現
      const weighted = pool.flatMap((c) => Array(1 + Math.min(miss[c[0]] || 0, 4)).fill(c) as Kana[])
      let c: Kana
      do c = pick(weighted)
      while (prev && c[0] === prev.item[0] && pool.length > 1)
      const s = script === "mix" ? (Math.random() < 0.5 ? 0 : 1) : +script
      const others = shuffle([...new Set(pool.map((x) => x[2]))].filter((r) => r !== c[2])).slice(0, 3)
      return { item: c, char: c[s], options: shuffle([c[2], ...others]) }
    })
    setAnswer(null)
    setTyped("")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pool, script])

  useEffect(next, [next, mode])
  useEffect(() => {
    if (answer === null && mode === "type") inputRef.current?.focus()
    if (answer !== null) nextRef.current?.focus()
  }, [answer, mode, q])

  if (!q) return null
  const right = q.item[2]
  const isRight = (a: string) => a === right || (ALT[right] || []).includes(a)
  const ok = answer === null ? null : isRight(answer)

  const submit = (a: string) => {
    if (answer !== null) return
    const good = isRight(a)
    setAnswer(a)
    setScore((s) => ({ right: s.right + +good, total: s.total + 1 }))
    setMiss((m) => {
      const k = q.item[0]
      const n = { ...m }
      if (good) {
        if (n[k]) n[k]--
        if (!n[k]) delete n[k]
      } else n[k] = (n[k] || 0) + 1
      return n
    })
    speak(q.char, 0.7)
  }

  const weak = Object.entries(miss).sort((a, b) => b[1] - a[1]).slice(0, 12)

  return (
    <div>
      <Toolbar>
        <Options
          label="文字"
          value={script}
          onChange={setScript}
          options={[["0", "平假名"], ["1", "片假名"], ["mix", "混合"]]}
        />
        <Options label="題型" value={mode} onChange={setMode} options={[["choice", "選擇題"], ["type", "輸入拼音"]]} />
        <SwitchField label="包含濁音" checked={dakuten} onChange={setDakuten} />
      </Toolbar>

      <Card className="mx-auto max-w-xl text-center">
        <CardHeader>
          <CardDescription>
            {score.total
              ? `本次：${score.right} / ${score.total}（${Math.round((score.right / score.total) * 100)}%）`
              : "看假名，選出正確的讀音"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <button className="text-7xl sm:text-8xl" onClick={() => speak(q.char, 0.7)} aria-label="播放發音">
            {q.char}
          </button>

          {mode === "choice" ? (
            <div className="grid grid-cols-2 gap-3">
              {q.options.map((o) => (
                <AnswerButton
                  key={o}
                  disabled={answer !== null}
                  onClick={() => submit(o)}
                  state={answer === null ? "idle" : o === right ? "right" : o === answer ? "wrong" : "dim"}
                >
                  {o}
                </AnswerButton>
              ))}
            </div>
          ) : (
            <form
              className="mx-auto flex max-w-xs gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (answer !== null) next()
                else if (typed.trim()) submit(typed.trim().toLowerCase())
              }}
            >
              <Input
                ref={inputRef}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                disabled={answer !== null}
                autoComplete="off"
                autoCapitalize="off"
                placeholder="輸入羅馬拼音，例如 ka"
                className="h-10 text-center text-base"
              />
              <Button type="submit" size="lg" disabled={answer !== null}>
                確認
              </Button>
            </form>
          )}

          <Feedback ok={ok}>{ok ? "答對了！" : `答錯了，正確答案：${right}`}</Feedback>
          {answer !== null && (
            <Button ref={nextRef} onClick={next} size="lg">
              下一題 <ArrowRight />
            </Button>
          )}
        </CardContent>
      </Card>

      {weak.length > 0 && (
        <div className="text-muted-foreground mx-auto mt-4 flex max-w-xl flex-wrap items-center justify-center gap-1.5 text-sm">
          需要加強：
          {weak.map(([k]) => (
            <Badge key={k} variant="secondary" className="text-primary text-sm">
              {k}
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}
