import { useState } from "react"
import { ArrowLeft, Check, ExternalLink, Music, Plus, Trash2, Volume2 } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { RubyText, RubyWord, plainReading } from "@/daily/Furigana"
import { cardId, today, type Card as SrsCard } from "@/daily/srs"
import { speak, useStored } from "@/lib/learn"

import { SONGS, type Song } from "./data"

type MySong = { id: string; title: string; artist: string; lyrics: string; notes: Record<number, string> }

type View = { name: "list" } | { name: "song"; id: string } | { name: "mine"; id: string } | { name: "new" }

export function Songs() {
  const [view, setView] = useState<View>({ name: "list" })
  const [mine, setMine] = useStored<MySong[]>("mySongs", [])
  const back = () => setView({ name: "list" })

  if (view.name === "song") return <SongPage song={SONGS.find((s) => s.id === view.id)!} onBack={back} />
  if (view.name === "new")
    return (
      <NewSong
        onBack={back}
        onSave={(s) => {
          setMine((m) => [...m, s])
          setView({ name: "mine", id: s.id })
        }}
      />
    )
  if (view.name === "mine") {
    const s = mine.find((x) => x.id === view.id)
    if (s)
      return (
        <MySongPage
          song={s}
          onBack={back}
          onChange={(n) => setMine((m) => m.map((x) => (x.id === n.id ? n : x)))}
          onDelete={() => {
            setMine((m) => m.filter((x) => x.id !== s.id))
            back()
          }}
        />
      )
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <section className="space-y-3">
        <h2 className="font-semibold">歌曲解析</h2>
        {SONGS.map((s) => (
          <button key={s.id} className="block w-full text-left" onClick={() => setView({ name: "song", id: s.id })}>
            <Card className="hover:border-primary py-4 transition-colors">
              <CardContent className="flex items-center gap-4 px-4">
                <div className="bg-primary/10 text-primary flex size-12 shrink-0 items-center justify-center rounded-lg">
                  <Music />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-lg font-medium">
                    <RubyWord word={s.title} reading={s.titleReading} />
                  </div>
                  <div className="text-muted-foreground text-sm">
                    {s.artist} · {s.year}
                  </div>
                </div>
                <Badge variant="secondary">{s.vocab.length} 個單字</Badge>
              </CardContent>
            </Card>
          </button>
        ))}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">我的歌</h2>
          <Button variant="outline" size="sm" onClick={() => setView({ name: "new" })}>
            <Plus /> 新增歌曲
          </Button>
        </div>
        <p className="text-muted-foreground text-sm">
          自己貼上歌詞，每一行都能聽發音、寫翻譯和筆記。內容只存在這支手機的瀏覽器裡，不會公開。
        </p>
        {mine.map((s) => (
          <button key={s.id} className="block w-full text-left" onClick={() => setView({ name: "mine", id: s.id })}>
            <Card className="hover:border-primary py-4 transition-colors">
              <CardContent className="flex items-center justify-between gap-3 px-4">
                <div className="min-w-0">
                  <div className="truncate font-medium">{s.title}</div>
                  {s.artist && <div className="text-muted-foreground truncate text-sm">{s.artist}</div>}
                </div>
                <Badge variant="outline">
                  已寫 {Object.values(s.notes).filter(Boolean).length} / {lines(s.lyrics).length} 句
                </Badge>
              </CardContent>
            </Card>
          </button>
        ))}
      </section>
    </div>
  )
}

const lines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean)

function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <Button variant="ghost" size="sm" className="-ml-2 mb-2" onClick={onBack}>
      <ArrowLeft /> 返回歌曲列表
    </Button>
  )
}

function SongPage({ song, onBack }: { song: Song; onBack: () => void }) {
  const [cards, setCards] = useStored<Record<string, SrsCard>>("srs", {})
  const added = song.vocab.filter((w) => cards[cardId(w)]).length
  const addAll = () => {
    const day = today()
    setCards((c) => {
      const n = { ...c }
      for (const w of song.vocab) n[cardId(w)] ??= { due: day, ivl: 0, ease: 2.5, reps: 0, lapses: 0, first: day }
      return n
    })
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <BackButton onBack={onBack} />
      <Card>
        <CardHeader>
          <CardDescription>
            {song.artist} · {song.year}
          </CardDescription>
          <CardTitle className="text-3xl leading-relaxed font-bold">
            <RubyWord word={song.title} reading={song.titleReading} />
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="leading-relaxed">{song.about}</p>
          {song.links.map((l) => (
            <Button key={l.href} variant="outline" className="h-11 w-full" asChild>
              <a href={l.href} target="_blank" rel="noreferrer">
                <ExternalLink /> {l.label}
              </a>
            </Button>
          ))}
          <p className="text-muted-foreground text-sm">
            歌詞有著作權，這裡沒有收錄。完整歌詞可以在 Spotify、Apple Music 等串流平台看到；也可以貼到「我的歌」裡，自己逐句做筆記。
          </p>
        </CardContent>
      </Card>

      <h2 className="pt-2 font-semibold">聽歌重點</h2>
      {song.points.map((p, i) => (
        <Card key={i} className="gap-3">
          <CardHeader>
            <CardTitle className="text-base">
              {i + 1}. {p.title}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm leading-relaxed">{p.explain}</p>
            <div className="bg-muted/50 flex items-start gap-3 rounded-lg p-3">
              <div className="min-w-0 flex-1">
                <div className="text-lg leading-loose">
                  <RubyText text={p.ex} />
                </div>
                <div className="text-muted-foreground text-sm">{p.exm}</div>
              </div>
              <Button
                variant="outline"
                size="icon"
                className="size-9 shrink-0 rounded-full"
                onClick={() => speak(plainReading(p.ex))}
                aria-label="播放例句"
              >
                <Volume2 />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}

      <div className="flex items-center justify-between gap-2 pt-2">
        <h2 className="font-semibold">相關單字</h2>
        <Button size="sm" onClick={addAll} disabled={added === song.vocab.length}>
          {added === song.vocab.length ? <Check /> : <Plus />}
          {added === song.vocab.length ? "已加入每日學習" : "全部加入每日學習"}
        </Button>
      </div>
      <Card className="py-2">
        <CardContent className="divide-y px-4">
          {song.vocab.map((w) => (
            <div key={w.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <div className="text-xl leading-relaxed">
                  <RubyWord word={w.w} reading={w.r} />
                </div>
                <div className="text-sm">
                  {w.m} <span className="text-muted-foreground">· {w.pos}</span>
                </div>
              </div>
              {cards[cardId(w)] && (
                <Badge variant="secondary" className="text-success">
                  <Check /> 已加入
                </Badge>
              )}
              <Button
                variant="outline"
                size="icon"
                className="size-9 shrink-0 rounded-full"
                onClick={() => speak(w.r)}
                aria-label="播放發音"
              >
                <Volume2 />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
      <p className="text-muted-foreground text-sm">加入後會出現在「今日學習」的複習裡，不佔每天的新單字名額。</p>
    </div>
  )
}

function NewSong({ onBack, onSave }: { onBack: () => void; onSave: (s: MySong) => void }) {
  const [title, setTitle] = useState("")
  const [artist, setArtist] = useState("")
  const [lyrics, setLyrics] = useState("")
  const ok = title.trim() && lines(lyrics).length > 0
  return (
    <div className="mx-auto max-w-xl">
      <BackButton onBack={onBack} />
      <Card>
        <CardHeader>
          <CardTitle>新增歌曲</CardTitle>
          <CardDescription>歌詞只會存在這支手機的瀏覽器裡，不會上傳或公開。</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="歌名" className="h-11 text-base" />
          <Input value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="歌手（可不填）" className="h-11 text-base" />
          <Textarea
            value={lyrics}
            onChange={(e) => setLyrics(e.target.value)}
            placeholder="貼上歌詞，一行一句"
            className="field-sizing-fixed h-60 text-base"
          />
          <Button
            className="h-11 w-full"
            disabled={!ok}
            onClick={() =>
              onSave({ id: String(Date.now()), title: title.trim(), artist: artist.trim(), lyrics, notes: {} })
            }
          >
            儲存
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

function MySongPage({
  song,
  onBack,
  onChange,
  onDelete,
}: {
  song: MySong
  onBack: () => void
  onChange: (s: MySong) => void
  onDelete: () => void
}) {
  const [armed, setArmed] = useState(false)
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <BackButton onBack={onBack} />
      <div>
        <h2 className="text-2xl font-bold">{song.title}</h2>
        {song.artist && <p className="text-muted-foreground">{song.artist}</p>}
      </div>
      <p className="text-muted-foreground text-sm">
        點喇叭聽發音，在下面寫自己的翻譯或筆記。看不懂的句子可以貼給 Claude 問。
      </p>
      <div className="space-y-3">
        {lines(song.lyrics).map((l, i) => (
          <Card key={i} className="gap-2 py-3">
            <CardContent className="space-y-2 px-3">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1 pt-1 text-lg">{l}</div>
                <Button
                  variant="outline"
                  size="icon"
                  className="size-9 shrink-0 rounded-full"
                  onClick={() => speak(l)}
                  aria-label="播放這一句"
                >
                  <Volume2 />
                </Button>
              </div>
              <Textarea
                value={song.notes[i] ?? ""}
                onChange={(e) => onChange({ ...song, notes: { ...song.notes, [i]: e.target.value } })}
                placeholder="我的翻譯／筆記"
                className="min-h-10 text-base"
              />
            </CardContent>
          </Card>
        ))}
      </div>
      <Button
        variant={armed ? "destructive" : "outline"}
        className="h-11 w-full"
        onClick={() => (armed ? onDelete() : setArmed(true))}
      >
        <Trash2 /> {armed ? "再按一次確認刪除" : "刪除這首歌"}
      </Button>
    </div>
  )
}
