import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowRight, BookOpenCheck, Brain, Flame, PartyPopper, Plus, Sparkles, Volume2 } from "lucide-react"

import { AnswerButton, Feedback, SwitchField } from "@/components/controls"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card as UICard, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { shuffle, speak, useStored } from "@/lib/learn"
import { cn } from "@/lib/utils"

import { RubyText, RubyWord, plainReading } from "./Furigana"
import {
  BY_ID,
  DECK,
  DECK_IDS,
  DEFAULT_SETTINGS,
  MAX_REVIEWS,
  addDays,
  grade,
  newCard,
  newQuota,
  nextLabel,
  streak,
  today,
  type Card,
  type DayLog,
  type DeckWord,
  type Grade,
  type Settings,
} from "./srs"

type Stage =
  | { name: "home" }
  | { name: "review"; queue: string[]; retry: Set<string>; next: string[] }
  | { name: "learn"; ids: string[]; i: number }
  | { name: "quiz"; ids: string[]; qs: Question[]; i: number; missed: Set<string> }
  | { name: "done" }

type QType = "jp2zh" | "zh2jp" | "listen"
type Question = { id: string; type: QType; options: DeckWord[] }

const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window

function makeQuestion(id: string, type: QType, pool: DeckWord[]): Question {
  const w = BY_ID.get(id)!
  // 干擾選項：意思和寫法都不能跟答案重複
  const others = shuffle(pool.filter((x) => x.id !== id && x.m !== w.m && x.w !== w.w))
  const picked: DeckWord[] = []
  for (const o of others) {
    if (picked.length === 3) break
    if (!picked.some((p) => p.m === o.m)) picked.push(o)
  }
  return { id, type, options: shuffle([w, ...picked]) }
}

export function Today({ active }: { active: boolean }) {
  const [cards, setCards] = useStored<Record<string, Card>>("srs", {})
  const [history, setHistory] = useStored<Record<string, DayLog>>("history", {})
  const [settings, setSettings] = useStored<Settings>("dailySettings", DEFAULT_SETTINGS)
  const [stage, setStage] = useState<Stage>({ name: "home" })
  const day = today()
  const log: DayLog = history[day] ?? { rev: 0, new: 0, right: 0, total: 0 }

  const due = useMemo(
    () =>
      Object.entries(cards)
        .filter(([id, c]) => c.due <= day && BY_ID.has(id))
        .sort((a, b) => (a[1].due < b[1].due ? -1 : 1))
        .map(([id]) => id),
    [cards, day]
  )
  // 只算每日單字庫的新字（從歌曲加入的單字不佔每日名額）
  const learnedToday = Object.entries(cards).filter(([id, c]) => c.first === day && DECK_IDS.has(id)).length
  const quota = newQuota(settings, due.length, learnedToday)
  const unseen = DECK.filter((w) => !cards[w.id])
  const newIds = unseen.slice(0, quota).map((w) => w.id)

  const updateLog = (f: (l: DayLog) => DayLog) =>
    setHistory((h) => ({ ...h, [day]: f(h[day] ?? { rev: 0, new: 0, right: 0, total: 0 }) }))

  const startLearn = (ids: string[]) => {
    if (!ids.length) return finish()
    // 一開始學就記錄下來：中途離開的話，這些字會出現在今天的複習裡
    setCards((c) => {
      const n = { ...c }
      for (const id of ids) n[id] ??= { due: day, ivl: 0, ease: 2.5, reps: 0, lapses: 0, first: day }
      return n
    })
    setStage({ name: "learn", ids, i: 0 })
  }

  const startQuiz = (ids: string[]) => {
    const pool = DECK.filter((w) => cards[w.id] || ids.includes(w.id))
    const types: QType[] = canSpeak ? ["jp2zh", "zh2jp", "listen"] : ["jp2zh", "zh2jp"]
    // 每個新字考兩種不同題型，打散順序
    const qs = shuffle(
      ids.flatMap((id) => shuffle(types).slice(0, 2).map((t) => makeQuestion(id, t, pool.length >= 8 ? pool : DECK)))
    )
    setStage({ name: "quiz", ids, qs, i: 0, missed: new Set() })
  }

  const finish = () => {
    updateLog((l) => ({ ...l, done: true }))
    setStage({ name: "done" })
  }

  const start = () => {
    const queue = due.slice(0, MAX_REVIEWS)
    // 新字數在按下開始時就決定好
    if (queue.length) setStage({ name: "review", queue, retry: new Set(), next: newIds })
    else startLearn(newIds)
  }

  // 離開這個分頁後再回來，完成畫面換回首頁
  useEffect(() => {
    if (!active && stage.name === "done") setStage({ name: "home" })
  }, [active, stage.name])

  if (stage.name === "review")
    return (
      <Review
        stage={stage}
        cards={cards}
        settings={settings}
        onGrade={(id, g, first) => {
          if (first) {
            setCards((c) => ({ ...c, [id]: grade(c[id], g, day) }))
            updateLog((l) => ({ ...l, rev: l.rev + 1 }))
          }
          const [, ...rest] = stage.queue
          const retry = new Set(stage.retry)
          // 忘記的字在今天最後再出現一次
          if (g === "again" && first) {
            retry.add(id)
            rest.push(id)
          }
          if (rest.length) setStage({ ...stage, queue: rest, retry })
          else startLearn(stage.next)
        }}
      />
    )

  if (stage.name === "learn")
    return (
      <Learn
        stage={stage}
        settings={settings}
        onNext={() =>
          stage.i + 1 < stage.ids.length ? setStage({ ...stage, i: stage.i + 1 }) : startQuiz(stage.ids)
        }
      />
    )

  if (stage.name === "quiz")
    return (
      <Quiz
        stage={stage}
        settings={settings}
        onAnswer={(right) => updateLog((l) => ({ ...l, right: l.right + +right, total: l.total + 1 }))}
        onNext={(missedNow) => {
          const q = stage.qs[stage.i]
          const missed = new Set(stage.missed)
          let qs = stage.qs
          if (missedNow) {
            // 答錯：之後換個題型再考一次（每個字最多補考一次）
            if (!missed.has(q.id)) {
              const pool = DECK.filter((w) => cards[w.id])
              qs = [...qs, makeQuestion(q.id, q.type === "jp2zh" ? "zh2jp" : "jp2zh", pool.length >= 8 ? pool : DECK)]
            }
            missed.add(q.id)
          }
          if (stage.i + 1 < qs.length) return setStage({ ...stage, qs, i: stage.i + 1, missed })
          setCards((c) => {
            const n = { ...c }
            for (const id of stage.ids) if (!n[id] || n[id].reps === 0) n[id] = newCard(day, missed.has(id))
            return n
          })
          updateLog((l) => ({ ...l, new: l.new + stage.ids.length }))
          finish()
        }}
      />
    )

  // ---- 首頁／完成頁 ----
  const done = !!log.done
  const s = streak(history, day)
  const learned = Object.keys(cards).filter((id) => DECK_IDS.has(id)).length
  const mature = Object.values(cards).filter((c) => c.ivl >= 21).length
  const remainingDays = settings.newPerDay ? Math.floor(unseen.length / settings.newPerDay) : Infinity
  const minutes = Math.max(1, Math.round(Math.min(due.length, MAX_REVIEWS) * 0.15 + newIds.length * 1.2))
  const extra = unseen.slice(0, 3).map((w) => w.id)

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <UICard>
        <CardHeader>
          <CardDescription>{formatDay(day)}</CardDescription>
          <CardTitle className="flex items-center gap-2 text-2xl">
            {done ? (
              <>
                <PartyPopper className="text-primary" /> 今天完成了！
              </>
            ) : (
              "今日學習"
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-3 gap-3 text-center">
            <Stat icon={Brain} label={done ? "已複習" : "要複習"} value={done ? log.rev : Math.min(due.length, MAX_REVIEWS)} />
            <Stat icon={Sparkles} label={done ? "新學" : "新單字"} value={done ? log.new : newIds.length} />
            <Stat icon={Flame} label="連續天數" value={s} accent />
          </div>

          {done ? (
            <>
              {log.total > 0 && (
                <p className="text-muted-foreground text-center text-sm">
                  測驗答對 {log.right} / {log.total}（{Math.round((log.right / log.total) * 100)}%）
                </p>
              )}
              {due.length > 0 && (
                <Button variant="outline" className="h-11 w-full" onClick={start}>
                  <Brain /> 還有 {due.length} 個要複習
                </Button>
              )}
              {extra.length > 0 && (
                <Button variant="outline" className="h-11 w-full" onClick={() => startLearn(extra)}>
                  <Plus /> 意猶未盡？再學 {extra.length} 個新字
                </Button>
              )}
            </>
          ) : (
            <>
              {quota < settings.newPerDay - learnedToday && due.length > 30 && (
                <p className="text-muted-foreground text-sm">
                  累積的複習比較多，今天先減少新單字，把舊的複習完比較重要。
                </p>
              )}
              <Button className="h-12 w-full text-base" onClick={start}>
                開始今天的學習（約 {minutes} 分鐘） <ArrowRight />
              </Button>
            </>
          )}
        </CardContent>
      </UICard>

      <UICard>
        <CardHeader>
          <CardTitle className="text-base">最近 5 週</CardTitle>
        </CardHeader>
        <CardContent>
          <Calendar history={history} day={day} />
        </CardContent>
      </UICard>

      <UICard>
        <CardHeader>
          <CardTitle className="text-base">學習統計</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span>已學單字</span>
            <span>
              {learned} / {DECK.length}
            </span>
          </div>
          <Progress value={(learned / DECK.length) * 100} />
          <div className="text-muted-foreground flex justify-between">
            <span>已熟練（間隔 3 週以上）</span>
            <span>{mature}</span>
          </div>
          {remainingDays < 14 && (
            <p className="text-muted-foreground">單字庫還剩約 {remainingDays} 天份，Claude 補充新內容後會自動出現。</p>
          )}
        </CardContent>
      </UICard>

      <UICard>
        <CardHeader>
          <CardTitle className="text-base">設定</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">每天新單字</span>
            <Select
              value={String(settings.newPerDay)}
              onValueChange={(v) => setSettings((s) => ({ ...s, newPerDay: Number(v) }))}
            >
              <SelectTrigger className="w-28" aria-label="每天新單字">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[3, 5, 6, 8, 10, 12, 15].map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n} 個
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <SwitchField
            label="漢字上方顯示讀音"
            checked={settings.furigana}
            onChange={(v) => setSettings((s) => ({ ...s, furigana: v }))}
          />
        </CardContent>
      </UICard>
    </div>
  )
}

function formatDay(day: string) {
  const [y, m, d] = day.split("-").map(Number)
  const w = "日一二三四五六"[new Date(y, m - 1, d).getDay()]
  return `${m} 月 ${d} 日（${w}）`
}

function Stat({ icon: Icon, label, value, accent }: { icon: typeof Brain; label: string; value: number; accent?: boolean }) {
  return (
    <div className="bg-muted/50 rounded-lg py-3">
      <Icon className={cn("mx-auto mb-1 size-5", accent ? "text-primary" : "text-muted-foreground")} />
      <div className="text-2xl font-semibold">{value}</div>
      <div className="text-muted-foreground text-xs">{label}</div>
    </div>
  )
}

function Calendar({ history, day }: { history: Record<string, DayLog>; day: string }) {
  // 以週為列，最後一列包含今天
  const [y, m, d] = day.split("-").map(Number)
  const dow = new Date(y, m - 1, d).getDay()
  const start = addDays(day, -dow - 28)
  const days = Array.from({ length: 35 }, (_, i) => addDays(start, i))
  return (
    <div>
      <div className="text-muted-foreground mb-1 grid grid-cols-7 gap-1.5 text-center text-xs">
        {[..."日一二三四五六"].map((c) => (
          <span key={c}>{c}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((x) => (
          <div
            key={x}
            title={x}
            className={cn(
              "aspect-square rounded-md",
              x > day ? "bg-transparent" : history[x]?.done ? "bg-success" : "bg-muted",
              x === day && "ring-primary ring-2 ring-offset-1 ring-offset-background"
            )}
          />
        ))}
      </div>
    </div>
  )
}

function StageHeader({ label, i, n }: { label: string; i: number; n: number }) {
  return (
    <div className="mb-3 space-y-2">
      <div className="text-muted-foreground flex justify-between text-sm">
        <span>{label}</span>
        <span>
          {i + 1} / {n}
        </span>
      </div>
      <Progress value={(i / n) * 100} />
    </div>
  )
}

function SpeakButton({ text, className }: { text: string; className?: string }) {
  return (
    <Button
      variant="outline"
      size="icon"
      className={cn("size-11 rounded-full", className)}
      onClick={(e) => {
        e.stopPropagation()
        speak(text)
      }}
      aria-label="播放發音"
    >
      <Volume2 />
    </Button>
  )
}

function Example({ w, furigana }: { w: DeckWord; furigana: boolean }) {
  return (
    <div className="bg-muted/50 flex items-start gap-3 rounded-lg p-3 text-left">
      <div className="min-w-0 flex-1">
        <div className="text-lg leading-loose">
          <RubyText text={w.ex} show={furigana} />
        </div>
        <div className="text-muted-foreground text-sm">{w.exm}</div>
      </div>
      <SpeakButton text={plainReading(w.ex)} className="size-9 shrink-0" />
    </div>
  )
}

function Review({
  stage,
  cards,
  settings,
  onGrade,
}: {
  stage: Extract<Stage, { name: "review" }>
  cards: Record<string, Card>
  settings: Settings
  onGrade: (id: string, g: Grade, first: boolean) => void
}) {
  const id = stage.queue[0]
  const w = BY_ID.get(id)!
  const [shown, setShown] = useState(false)
  const total = useRef(stage.queue.length)
  const doneCount = useRef(0)
  useEffect(() => setShown(false), [id, stage.queue.length])
  const first = !stage.retry.has(id)
  const c = cards[id]

  return (
    <div className="mx-auto max-w-xl">
      <StageHeader label={first ? "① 複習" : "① 複習（再看一次）"} i={doneCount.current} n={Math.max(total.current, doneCount.current + 1)} />
      <UICard className="min-h-80 text-center">
        <CardContent className="flex flex-1 flex-col items-center justify-center gap-4">
          <Badge variant="outline">{w.pos}</Badge>
          <div className="text-5xl leading-relaxed">
            <RubyWord word={w.w} reading={w.r} show={settings.furigana} />
          </div>
          {shown ? (
            <>
              <div className="flex items-center gap-3">
                <span className="text-muted-foreground text-lg">{w.r}</span>
                <SpeakButton text={w.r} className="size-9" />
              </div>
              <div className="text-2xl font-medium">{w.m}</div>
              <Example w={w} furigana={settings.furigana} />
            </>
          ) : (
            <p className="text-muted-foreground text-sm">先在心裡想想意思，再翻開答案</p>
          )}
        </CardContent>
      </UICard>
      <div className="mt-4">
        {!shown ? (
          <Button
            className="h-12 w-full text-base"
            onClick={() => {
              setShown(true)
              speak(w.r)
            }}
          >
            看答案
          </Button>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["again", "忘了", "border-destructive text-destructive"],
                ["hard", "模糊", ""],
                ["good", "記得", "border-success text-success"],
              ] as const
            ).map(([g, label, cls]) => (
              <Button
                key={g}
                variant="outline"
                className={cn("h-14 flex-col gap-0 text-base", cls)}
                onClick={() => {
                  if (first) doneCount.current++
                  if (g === "again" && first) total.current++
                  onGrade(id, g, first)
                }}
              >
                {label}
                {first && c && <span className="text-muted-foreground text-xs font-normal">{nextLabel(c, g)}</span>}
              </Button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function Learn({
  stage,
  settings,
  onNext,
}: {
  stage: Extract<Stage, { name: "learn" }>
  settings: Settings
  onNext: () => void
}) {
  const w = BY_ID.get(stage.ids[stage.i])!
  useEffect(() => speak(w.r), [w])
  return (
    <div className="mx-auto max-w-xl">
      <StageHeader label="② 新單字" i={stage.i} n={stage.ids.length} />
      <UICard className="text-center">
        <CardContent className="flex flex-col items-center gap-4">
          <Badge variant="outline">{w.pos}</Badge>
          <div className="text-5xl leading-relaxed">
            <RubyWord word={w.w} reading={w.r} show={settings.furigana} />
          </div>
          <div className="flex items-center gap-3">
            <span className="text-muted-foreground text-lg">{w.r}</span>
            <SpeakButton text={w.r} className="size-9" />
          </div>
          <div className="text-2xl font-medium">{w.m}</div>
          <Example w={w} furigana={settings.furigana} />
        </CardContent>
      </UICard>
      <Button className="mt-4 h-12 w-full text-base" onClick={onNext}>
        {stage.i + 1 < stage.ids.length ? "下一個" : "開始小測驗"} <ArrowRight />
      </Button>
    </div>
  )
}

function Quiz({
  stage,
  settings,
  onAnswer,
  onNext,
}: {
  stage: Extract<Stage, { name: "quiz" }>
  settings: Settings
  onAnswer: (right: boolean) => void
  onNext: (missed: boolean) => void
}) {
  const q = stage.qs[stage.i]
  const w = BY_ID.get(q.id)!
  const [answer, setAnswer] = useState<DeckWord | null>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    setAnswer(null)
    if (q.type === "listen") speak(w.r)
  }, [q, w])
  useEffect(() => {
    if (answer) nextRef.current?.focus()
  }, [answer])

  const ok = answer ? answer.id === w.id : null
  const prompt =
    q.type === "jp2zh" ? (
      <div className="text-5xl leading-relaxed">
        <RubyWord word={w.w} reading={w.r} show={settings.furigana} />
      </div>
    ) : q.type === "zh2jp" ? (
      <div className="text-3xl font-medium">{w.m}</div>
    ) : (
      <Button variant="outline" className="size-24 rounded-full" onClick={() => speak(w.r)} aria-label="再聽一次">
        <Volume2 className="size-10" />
      </Button>
    )

  return (
    <div className="mx-auto max-w-xl">
      <StageHeader label="③ 小測驗" i={stage.i} n={stage.qs.length} />
      <UICard className="text-center">
        <CardHeader>
          <CardDescription>
            {q.type === "jp2zh" ? "這個字是什麼意思？" : q.type === "zh2jp" ? "日文怎麼說？" : "聽發音，選出意思"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex min-h-24 items-center justify-center">{prompt}</div>
          <div className="grid grid-cols-2 gap-3">
            {q.options.map((o) => (
              <AnswerButton
                key={o.id}
                disabled={!!answer}
                onClick={() => {
                  setAnswer(o)
                  onAnswer(o.id === w.id)
                  if (q.type !== "listen") speak(w.r)
                }}
                state={!answer ? "idle" : o.id === w.id ? "right" : o.id === answer.id ? "wrong" : "dim"}
                className="flex-col gap-0"
              >
                {q.type === "zh2jp" ? (
                  <>
                    <span>{o.w}</span>
                    {o.w !== o.r && <span className="text-muted-foreground text-xs">{o.r}</span>}
                  </>
                ) : (
                  o.m
                )}
              </AnswerButton>
            ))}
          </div>
          <Feedback ok={ok}>
            {ok ? "答對了！" : `${w.w}（${w.r}）＝ ${w.m}`}
          </Feedback>
          {answer && (
            <Button ref={nextRef} size="lg" className="h-11 w-full" onClick={() => onNext(!ok)}>
              下一題 <ArrowRight />
            </Button>
          )}
        </CardContent>
      </UICard>
      {answer && !ok && (
        <div className="mt-4">
          <Example w={w} furigana={settings.furigana} />
        </div>
      )}
      {!answer && (
        <p className="text-muted-foreground mt-3 flex items-center justify-center gap-1.5 text-sm">
          <BookOpenCheck className="size-4" /> 答錯的字等一下會再考一次
        </p>
      )}
    </div>
  )
}
