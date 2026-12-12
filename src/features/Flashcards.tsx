import { useEffect, useMemo, useState } from "react"
import { ArrowLeft, ArrowRight, Check, RotateCcw, Shuffle, Volume2 } from "lucide-react"

import { CategorySelect, SwitchField, Toolbar } from "@/components/controls"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { VOCAB, type Word } from "@/data"
import { shuffle, speak, useStored } from "@/lib/learn"
import { cn } from "@/lib/utils"

export function Flashcards({ active }: { active: boolean }) {
  const [cat, setCat] = useState("")
  const [hideKnown, setHideKnown] = useState(false)
  const [reverse, setReverse] = useState(false)
  const [knownList, setKnownList] = useStored<string[]>("known", [])
  const known = useMemo(() => new Set(knownList), [knownList])
  const [list, setList] = useState<Word[]>([])
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)
  // 背面內容延遲更新，避免翻回正面時偷看到下一張的答案
  const [backWord, setBackWord] = useState<Word | null>(null)

  const all = VOCAB.filter((w) => !cat || w.cat === cat)
  const knownCount = all.filter((w) => known.has(w.jp)).length

  const build = (doShuffle = false) => {
    let l = VOCAB.filter((w) => !cat || w.cat === cat)
    if (hideKnown) l = l.filter((w) => !known.has(w.jp))
    setList(doShuffle ? shuffle(l) : l)
    setI(0)
    setFlipped(false)
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => build(), [cat, hideKnown])

  const w = list[i] as Word | undefined
  useEffect(() => {
    const t = setTimeout(() => setBackWord(w ?? null), 200)
    return () => clearTimeout(t)
  }, [w])

  const move = (d: number) => {
    if (!list.length) return
    setFlipped(false)
    setI((x) => (x + d + list.length) % list.length)
  }
  const flip = () => {
    if (!w) return
    if (!flipped) speak(w.kana)
    setFlipped((f) => !f)
  }
  const toggleKnown = () => {
    if (!w) return
    const isKnown = known.has(w.jp)
    setKnownList((k) => (isKnown ? k.filter((x) => x !== w.jp) : [...k, w.jp]))
    if (hideKnown && !isKnown) {
      setFlipped(false)
      setList((l) => l.filter((x) => x !== w))
      setI((x) => (x >= list.length - 1 ? 0 : x))
    } else move(1)
  }

  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, select, button, [role=combobox], [role=switch]")) return
      if (e.key === " ") {
        e.preventDefault()
        flip()
      }
      if (e.key === "ArrowRight") move(1)
      if (e.key === "ArrowLeft") move(-1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const face = "bg-card absolute inset-0 flex flex-col items-center justify-center rounded-xl border p-4 text-center shadow-sm [backface-visibility:hidden]"
  const tags = (x: Word | null | undefined) =>
    x && (
      <>
        <Badge variant="outline" className="absolute top-3 left-3">
          {x.cat}
        </Badge>
        {known.has(x.jp) && (
          <Badge variant="secondary" className="text-success absolute top-3 right-3">
            <Check /> 已記住
          </Badge>
        )}
      </>
    )

  return (
    <div>
      <Toolbar>
        <CategorySelect list={VOCAB} value={cat} onChange={setCat} />
        <SwitchField label="隱藏已記住的" checked={hideKnown} onChange={setHideKnown} />
        <SwitchField label="中文 → 日文" checked={reverse} onChange={setReverse} />
        <Button variant="outline" onClick={() => build(true)}>
          <Shuffle /> 洗牌
        </Button>
      </Toolbar>

      <div className="mx-auto max-w-md">
        <Progress value={all.length ? (knownCount / all.length) * 100 : 0} className="bg-muted [&>div]:bg-success" />
        <p className="text-muted-foreground mt-2 mb-3 text-sm">
          {w ? `第 ${i + 1} / ${list.length} 張 · ` : ""}已記住 {knownCount} / {all.length}
        </p>

        {w ? (
          <button
            onClick={flip}
            className="focus-visible:ring-ring/50 block h-60 w-full rounded-xl outline-none [perspective:1000px] focus-visible:ring-[3px] sm:h-64"
            aria-label="翻面"
          >
            <div
              className={cn(
                "relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d] motion-reduce:transition-none",
                flipped && "[transform:rotateY(180deg)]"
              )}
            >
              <div className={face}>
                {tags(w)}
                {reverse ? <div className="text-2xl">{w.zh}</div> : <div className="text-5xl">{w.jp}</div>}
              </div>
              <div className={cn(face, "bg-muted/40 [transform:rotateY(180deg)]")}>
                {tags(backWord)}
                {backWord && (
                  <>
                    <div className="text-5xl">{backWord.jp}</div>
                    {backWord.kana !== backWord.jp && (
                      <div className="text-muted-foreground mt-2 text-xl">{backWord.kana}</div>
                    )}
                    {!reverse && <div className="mt-3 text-2xl">{backWord.zh}</div>}
                  </>
                )}
              </div>
            </div>
          </button>
        ) : (
          <div className="bg-card text-muted-foreground flex h-60 items-center justify-center rounded-xl border sm:h-64">
            這個分類都記住了！
          </div>
        )}

        <p className="text-muted-foreground mt-3 text-center text-sm">點卡片翻面 · 鍵盤：空白鍵翻面、← → 切換</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <Button variant="outline" onClick={() => move(-1)} disabled={!w}>
            <ArrowLeft /> 上一張
          </Button>
          <Button variant="outline" onClick={() => w && speak(w.kana)} disabled={!w}>
            <Volume2 /> 發音
          </Button>
          <Button
            variant="outline"
            onClick={toggleKnown}
            disabled={!w}
            className={cn(w && known.has(w.jp) && "border-success text-success")}
          >
            {w && known.has(w.jp) ? (
              <>
                <RotateCcw /> 取消記住
              </>
            ) : (
              <>
                <Check /> 記住了
              </>
            )}
          </Button>
          <Button variant="outline" onClick={() => move(1)} disabled={!w}>
            下一張 <ArrowRight />
          </Button>
        </div>
      </div>
    </div>
  )
}
