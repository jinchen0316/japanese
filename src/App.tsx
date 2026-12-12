import { useState } from "react"
import { BookOpen, Grid3x3, Layers, ListChecks, MessageSquareText } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Flashcards } from "@/features/Flashcards"
import { KanaChart } from "@/features/KanaChart"
import { KanaQuiz } from "@/features/KanaQuiz"
import { Phrases } from "@/features/Phrases"
import { VocabQuiz } from "@/features/VocabQuiz"
import { store, useStored } from "@/lib/learn"

const TABS = [
  { id: "chart", label: "五十音表", icon: Grid3x3 },
  { id: "kanaQuiz", label: "假名測驗", icon: ListChecks },
  { id: "cards", label: "單字卡", icon: Layers },
  { id: "vocabQuiz", label: "單字測驗", icon: BookOpen },
  { id: "phrases", label: "常用句子", icon: MessageSquareText },
] as const

export default function App() {
  const [tab, setTab] = useStored<string>("tab", "chart")
  const [armed, setArmed] = useState(false)
  const current = TABS.some((t) => t.id === tab) ? tab : "chart"

  const reset = () => {
    if (!armed) {
      setArmed(true)
      setTimeout(() => setArmed(false), 3000)
      return
    }
    store.clear()
    location.reload()
  }

  return (
    <Tabs value={current} onValueChange={setTab} className="min-h-svh gap-0">
      <header className="bg-background/95 sticky top-0 z-10 border-b backdrop-blur">
        <div className="mx-auto max-w-4xl px-4 pt-4 pb-3">
          <h1 className="mb-3 flex items-baseline gap-2 text-xl font-bold">
            日文學習小站 <span className="text-primary text-base font-normal">にほんご</span>
          </h1>
          <div className="-mx-4 overflow-x-auto px-4">
            <TabsList className="h-10">
              {TABS.map(({ id, label, icon: Icon }) => (
                <TabsTrigger key={id} value={id} className="px-3">
                  <Icon /> {label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6">
        {/* forceMount：切換分頁時保留各頁的狀態（分數、目前卡片） */}
        <TabsContent value="chart" forceMount className="data-[state=inactive]:hidden">
          <KanaChart />
        </TabsContent>
        <TabsContent value="kanaQuiz" forceMount className="data-[state=inactive]:hidden">
          <KanaQuiz />
        </TabsContent>
        <TabsContent value="cards" forceMount className="data-[state=inactive]:hidden">
          <Flashcards active={current === "cards"} />
        </TabsContent>
        <TabsContent value="vocabQuiz" forceMount className="data-[state=inactive]:hidden">
          <VocabQuiz active={current === "vocabQuiz"} />
        </TabsContent>
        <TabsContent value="phrases" forceMount className="data-[state=inactive]:hidden">
          <Phrases />
        </TabsContent>
      </main>

      <footer className="text-muted-foreground flex items-center justify-center gap-1 pb-6 text-sm">
        學習進度自動儲存在這台裝置的瀏覽器中 ·
        <Button variant="link" size="sm" className="h-auto px-1" onClick={reset}>
          {armed ? "再按一次確認清除" : "清除進度"}
        </Button>
      </footer>
    </Tabs>
  )
}
