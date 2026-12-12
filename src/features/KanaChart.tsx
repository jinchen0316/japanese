import { useState } from "react"
import { Volume2 } from "lucide-react"

import { Options, SwitchField, Toolbar } from "@/components/controls"
import { KANA_BASIC, KANA_DAKUTEN, KANA_YOON } from "@/data"
import { speak } from "@/lib/learn"
import { cn } from "@/lib/utils"

const SETS = { basic: KANA_BASIC, dakuten: KANA_DAKUTEN, yoon: KANA_YOON }

export function KanaChart() {
  const [script, setScript] = useState<"0" | "1">("0")
  const [set, setSet] = useState<keyof typeof SETS>("basic")
  const [romaji, setRomaji] = useState(true)
  const [playing, setPlaying] = useState<string | null>(null)
  const s = +script
  const rows = SETS[set]

  const play = (k: string) => {
    speak(k, 0.7)
    setPlaying(k)
    setTimeout(() => setPlaying((p) => (p === k ? null : p)), 500)
  }

  return (
    <div>
      <Toolbar>
        <Options label="文字" value={script} onChange={setScript} options={[["0", "平假名"], ["1", "片假名"]]} />
        <Options
          label="種類"
          value={set}
          onChange={setSet}
          options={[["basic", "清音"], ["dakuten", "濁音／半濁音"], ["yoon", "拗音"]]}
        />
        <SwitchField label="顯示羅馬拼音" checked={romaji} onChange={setRomaji} />
      </Toolbar>
      <p className="text-muted-foreground mb-3 flex items-center gap-1.5 text-sm">
        <Volume2 className="size-4" /> 點一下假名可以聽發音
      </p>
      <div className="mx-auto grid max-w-2xl gap-2">
        {rows.map((row, i) => (
          <div key={i} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))` }}>
            {row.map((c, j) =>
              c ? (
                <button
                  key={j}
                  onClick={() => play(c[s])}
                  className={cn(
                    "bg-card hover:border-primary focus-visible:ring-ring/50 flex aspect-[1/0.9] flex-col items-center justify-center rounded-xl border shadow-xs transition-all outline-none hover:-translate-y-0.5 focus-visible:ring-[3px] motion-reduce:transition-none",
                    playing === c[s] && "border-primary bg-primary/10"
                  )}
                >
                  <span className="text-2xl sm:text-4xl">{c[s]}</span>
                  <span className={cn("text-muted-foreground mt-0.5 text-xs", !romaji && "invisible")}>{c[2]}</span>
                  <span className="text-muted-foreground/60 text-xs">{c[1 - s]}</span>
                </button>
              ) : (
                <div key={j} />
              )
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
