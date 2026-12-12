import { useEffect } from "react"
import { BookOpen, CalendarCheck, Grid3x3, Layers, ListChecks, MessageSquareText, Music } from "lucide-react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Today } from "@/daily/Today"
import { BackupDialog } from "@/features/Backup"
import { Flashcards } from "@/features/Flashcards"
import { KanaChart } from "@/features/KanaChart"
import { KanaQuiz } from "@/features/KanaQuiz"
import { Phrases } from "@/features/Phrases"
import { Songs } from "@/songs/Songs"
import { VocabQuiz } from "@/features/VocabQuiz"
import { useStored } from "@/lib/learn"

const TABS = [
  { id: "today", label: "今日學習", icon: CalendarCheck },
  { id: "chart", label: "五十音表", icon: Grid3x3 },
  { id: "kanaQuiz", label: "假名測驗", icon: ListChecks },
  { id: "cards", label: "單字卡", icon: Layers },
  { id: "vocabQuiz", label: "單字測驗", icon: BookOpen },
  { id: "phrases", label: "常用句子", icon: MessageSquareText },
  { id: "songs", label: "日文歌", icon: Music },
] as const

export default function App() {
  // 網址加上 #today（每日通知的連結）會直接打開今日學習
  const [tab, setTab] = useStored<string>("tab", "today")
  useEffect(() => {
    const go = () => {
      const h = location.hash.slice(1)
      if (TABS.some((t) => t.id === h)) setTab(h)
    }
    go()
    window.addEventListener("hashchange", go)
    return () => window.removeEventListener("hashchange", go)
  }, [setTab])
  const current = TABS.some((t) => t.id === tab) ? tab : "today"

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
        <TabsContent value="today" forceMount className="data-[state=inactive]:hidden">
          <Today active={current === "today"} />
        </TabsContent>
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
        <TabsContent value="songs" forceMount className="data-[state=inactive]:hidden">
          <Songs />
        </TabsContent>
      </main>

      <footer className="text-muted-foreground flex flex-col items-center gap-2 pb-8 text-sm">
        <span>學習進度自動儲存在這個瀏覽器中</span>
        <BackupDialog />
      </footer>
    </Tabs>
  )
}
