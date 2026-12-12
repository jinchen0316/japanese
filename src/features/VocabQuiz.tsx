import { useCallback, useEffect, useRef, useState } from "react"
import { ArrowRight } from "lucide-react"

import { AnswerButton, CategorySelect, Feedback, Options, Toolbar } from "@/components/controls"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card"
import { VOCAB, type Word } from "@/data"
import { pick, shuffle, speak } from "@/lib/learn"

export function VocabQuiz({ active }: { active: boolean }) {
  const [cat, setCat] = useState("")
  const [dir, setDir] = useState<"jp2zh" | "zh2jp">("jp2zh")
  const [score, setScore] = useState({ right: 0, total: 0 })
  const [q, setQ] = useState<{ word: Word; options: Word[] } | null>(null)
  const [answer, setAnswer] = useState<Word | null>(null)
  const nextRef = useRef<HTMLButtonElement>(null)

  const next = useCallback(() => {
    setQ((prev) => {
      const pool = VOCAB.filter((w) => !cat || w.cat === cat)
      let w: Word
      do w = pick(pool)
      while (prev && w === prev.word && pool.length > 1)
      const same = VOCAB.filter((x) => x.cat === w.cat && x !== w)
      const others = shuffle(same.length >= 3 ? same : VOCAB.filter((x) => x !== w)).slice(0, 3)
      return { word: w, options: shuffle([w, ...others]) }
    })
    setAnswer(null)
  }, [cat])

  useEffect(next, [next, dir])
  useEffect(() => {
    if (active && q && dir === "jp2zh" && answer === null) speak(q.word.kana)
    if (answer) nextRef.current?.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, answer, active])

  if (!q) return null
  const w = q.word
  const ok = answer === null ? null : answer === w

  const choose = (o: Word) => {
    if (answer) return
    setAnswer(o)
    setScore((s) => ({ right: s.right + +(o === w), total: s.total + 1 }))
    if (dir === "zh2jp") speak(w.kana)
  }

  return (
    <div>
      <Toolbar>
        <CategorySelect list={VOCAB} value={cat} onChange={setCat} />
        <Options label="方向" value={dir} onChange={setDir} options={[["jp2zh", "日 → 中"], ["zh2jp", "中 → 日"]]} />
      </Toolbar>

      <Card className="mx-auto max-w-xl text-center">
        <CardHeader>
          <CardDescription>
            {score.total
              ? `本次：${score.right} / ${score.total}`
              : dir === "jp2zh"
                ? "選出正確的中文意思"
                : "選出正確的日文"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <button className="block w-full py-2" onClick={() => speak(w.kana)} aria-label="播放發音">
            {dir === "jp2zh" ? (
              <>
                <div className="text-4xl">{w.jp}</div>
                {w.kana !== w.jp && <div className="text-muted-foreground mt-1">{w.kana}</div>}
              </>
            ) : (
              <div className="text-4xl">{w.zh}</div>
            )}
          </button>
          <div className="grid grid-cols-2 gap-3">
            {q.options.map((o) => (
              <AnswerButton
                key={o.jp}
                disabled={!!answer}
                onClick={() => choose(o)}
                state={!answer ? "idle" : o === w ? "right" : o === answer ? "wrong" : "dim"}
                className="flex-col gap-0"
              >
                {dir === "jp2zh" ? (
                  o.zh
                ) : (
                  <>
                    <span>{o.jp}</span>
                    {o.kana !== o.jp && <span className="text-muted-foreground text-xs">{o.kana}</span>}
                  </>
                )}
              </AnswerButton>
            ))}
          </div>
          <Feedback ok={ok}>{ok ? "答對了！" : `答錯了：${w.jp}（${w.kana}）＝ ${w.zh}`}</Feedback>
          {answer && (
            <Button ref={nextRef} onClick={next} size="lg">
              下一題 <ArrowRight />
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
