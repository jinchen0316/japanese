import { useState } from "react"
import { Volume2 } from "lucide-react"

import { CategorySelect, SwitchField, Toolbar } from "@/components/controls"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { PHRASES } from "@/data"
import { speak } from "@/lib/learn"
import { cn } from "@/lib/utils"

export function Phrases() {
  const [cat, setCat] = useState("")
  const [hideZh, setHideZh] = useState(false)
  const [revealed, setRevealed] = useState<Set<string>>(new Set())

  const toggle = (k: string) =>
    setRevealed((r) => {
      const n = new Set(r)
      if (n.has(k)) n.delete(k)
      else n.add(k)
      return n
    })

  return (
    <div>
      <Toolbar>
        <CategorySelect list={PHRASES} value={cat} onChange={setCat} />
        <SwitchField
          label="遮住中文（自我測試）"
          checked={hideZh}
          onChange={(v) => {
            setHideZh(v)
            setRevealed(new Set())
          }}
        />
      </Toolbar>
      <div className="grid gap-3">
        {PHRASES.filter((p) => !cat || p.cat === cat).map((p) => {
          const blur = hideZh && !revealed.has(p.jp)
          return (
            <Card key={p.jp} className="py-4">
              <CardContent className="flex items-center gap-4 px-4">
                <Button
                  variant="outline"
                  size="icon"
                  className="size-11 shrink-0 rounded-full"
                  onClick={() => speak(p.kana)}
                  aria-label="播放發音"
                >
                  <Volume2 />
                </Button>
                <div className="min-w-0 flex-1">
                  <div className="text-xl">{p.jp}</div>
                  {p.kana !== p.jp.replace(/。$/, "") && (
                    <div className="text-muted-foreground text-sm">{p.kana}</div>
                  )}
                  <button
                    type="button"
                    disabled={!hideZh}
                    onClick={() => toggle(p.jp)}
                    className={cn(
                      "mt-1 text-left transition-[filter] motion-reduce:transition-none",
                      blur && "blur-sm select-none"
                    )}
                  >
                    {p.zh}
                  </button>
                </div>
                <Badge variant="secondary" className="hidden sm:inline-flex">
                  {p.cat}
                </Badge>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
