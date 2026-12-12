import { useRef, useState } from "react"
import { Check, Copy, DatabaseBackup, RotateCcw, Trash2, Upload } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { store } from "@/lib/learn"

const APP = "japanese-learning"

type Backup = { app: string; version: number; exportedAt: string; data: Record<string, unknown> }

/** 本地時間，例如 2026-12-13 08:05 */
function now() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

function summary(data: Record<string, unknown>) {
  const known = Array.isArray(data.known) ? data.known.length : 0
  const miss = data.kanaMiss && typeof data.kanaMiss === "object" ? Object.keys(data.kanaMiss).length : 0
  const daily = data.srs && typeof data.srs === "object" ? Object.keys(data.srs).length : 0
  const days = data.history && typeof data.history === "object" ? Object.keys(data.history).length : 0
  return `每日學習 ${daily} 個單字（${days} 天紀錄）· 單字卡記住 ${known} 個 · 需加強 ${miss} 個假名`
}

function parse(text: string): Backup | string {
  const start = text.indexOf("{")
  const end = text.lastIndexOf("}")
  if (start < 0 || end < start) return "找不到備份碼，請確認有完整貼上（從 { 開始到 } 結束）。"
  try {
    const b = JSON.parse(text.slice(start, end + 1)) as Backup
    if (b.app !== APP || !b.data || typeof b.data !== "object") return "這不是本網站的備份碼。"
    return b
  } catch {
    return "備份碼不完整或格式錯誤，請重新複製一次。"
  }
}

function ExportPanel() {
  const [code] = useState(() => {
    const data = store.all()
    delete data.tab
    return JSON.stringify({ app: APP, version: 1, exportedAt: now(), data } satisfies Backup)
  })
  const [copied, setCopied] = useState<"" | "ok" | "manual">("")
  const ref = useRef<HTMLTextAreaElement>(null)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied("ok")
      store.set("lastBackup", now())
    } catch {
      ref.current?.focus()
      ref.current?.select()
      setCopied("manual")
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm">{summary(JSON.parse(code).data)}</p>
      <Textarea
        ref={ref}
        readOnly
        value={code}
        onFocus={(e) => e.target.select()}
        className="field-sizing-fixed h-28 font-mono text-xs break-all"
        aria-label="備份碼"
      />
      <Button className="h-11 w-full" onClick={copy}>
        {copied === "ok" ? <Check /> : <Copy />}
        {copied === "ok" ? "已複製" : "複製備份碼"}
      </Button>
      {copied === "manual" && (
        <p className="text-muted-foreground text-sm">無法自動複製，已幫你選取文字，請長按後手動複製。</p>
      )}
      <p className="text-muted-foreground text-sm">
        可以把備份碼存到記事本或傳給自己。換手機、換瀏覽器時貼到「還原」就能接著學；貼給 Claude，它就能看到你的學習狀況。
      </p>
    </div>
  )
}

function ImportPanel() {
  const [text, setText] = useState("")
  const [armed, setArmed] = useState(false)
  const result = text.trim() ? parse(text) : null

  const restore = () => {
    if (!result || typeof result === "string") return
    if (!armed) {
      setArmed(true)
      return
    }
    store.clear()
    for (const [k, v] of Object.entries(result.data)) store.set(k, v)
    location.reload()
  }

  return (
    <div className="space-y-3">
      <Textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setArmed(false)
        }}
        placeholder="把備份碼貼在這裡"
        className="field-sizing-fixed h-28 font-mono text-xs break-all"
        aria-label="貼上備份碼"
      />
      {typeof result === "string" && <p className="text-destructive text-sm">{result}</p>}
      {result && typeof result === "object" && (
        <p className="text-sm">
          備份時間：{result.exportedAt}
          <br />
          {summary(result.data)}
        </p>
      )}
      <Button
        className="h-11 w-full"
        variant={armed ? "destructive" : "default"}
        disabled={!result || typeof result === "string"}
        onClick={restore}
      >
        <Upload />
        {armed ? "再按一次：用備份取代目前的進度" : "還原這份備份"}
      </Button>
    </div>
  )
}

function ClearPanel() {
  const [armed, setArmed] = useState(false)
  return (
    <div className="space-y-3">
      <p className="text-sm">清除這個瀏覽器裡的所有學習進度。建議先到「備份」複製一份備份碼。</p>
      <Button
        variant={armed ? "destructive" : "outline"}
        className="h-11 w-full"
        onClick={() => {
          if (!armed) return setArmed(true)
          store.clear()
          location.reload()
        }}
      >
        <Trash2 />
        {armed ? "再按一次確認清除" : "清除所有進度"}
      </Button>
    </div>
  )
}

export function BackupDialog() {
  const [open, setOpen] = useState(false)
  const last = open ? store.get<string | null>("lastBackup", null) : null
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <DatabaseBackup /> 備份／還原進度
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>學習進度</DialogTitle>
          <DialogDescription>
            進度存在這個瀏覽器裡。{last ? `上次備份：${last}` : "還沒有備份過。"}
          </DialogDescription>
        </DialogHeader>
        {/* 每次打開都重新產生備份碼 */}
        {open && (
          <Tabs defaultValue="export">
            <TabsList className="w-full">
              <TabsTrigger value="export">
                <Copy /> 備份
              </TabsTrigger>
              <TabsTrigger value="import">
                <RotateCcw /> 還原
              </TabsTrigger>
              <TabsTrigger value="clear">
                <Trash2 /> 清除
              </TabsTrigger>
            </TabsList>
            <TabsContent value="export" className="pt-2">
              <ExportPanel />
            </TabsContent>
            <TabsContent value="import" className="pt-2">
              <ImportPanel />
            </TabsContent>
            <TabsContent value="clear" className="pt-2">
              <ClearPanel />
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  )
}
