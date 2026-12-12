import { useId } from "react"
import { Check, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { categories } from "@/lib/learn"
import { cn } from "@/lib/utils"

const ALL = "__all__"

export function CategorySelect({
  list,
  value,
  onChange,
}: {
  list: { cat: string }[]
  value: string
  onChange: (v: string) => void
}) {
  return (
    <Select value={value || ALL} onValueChange={(v) => onChange(v === ALL ? "" : v)}>
      <SelectTrigger className="w-44" aria-label="分類">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>全部分類（{list.length}）</SelectItem>
        {categories(list).map((c) => (
          <SelectItem key={c} value={c}>
            {c}（{list.filter((x) => x.cat === c).length}）
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function Options<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (v: T) => void
  options: [T, string][]
  label: string
}) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      value={value}
      onValueChange={(v) => v && onChange(v as T)}
      aria-label={label}
    >
      {options.map(([v, text]) => (
        <ToggleGroupItem
          key={v}
          value={v}
          className="flex-none px-3 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
        >
          {text}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export function SwitchField({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  const id = useId()
  return (
    <div className="flex items-center gap-2">
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
      <Label htmlFor={id} className="font-normal">
        {label}
      </Label>
    </div>
  )
}

export function Toolbar({ children }: { children: React.ReactNode }) {
  return <div className="mb-4 flex flex-wrap items-center gap-3">{children}</div>
}

/** 測驗答案按鈕：answered 後標出對錯 */
export function AnswerButton({
  state,
  className,
  ...props
}: React.ComponentProps<typeof Button> & { state: "idle" | "right" | "wrong" | "dim" }) {
  return (
    <Button
      variant="outline"
      className={cn(
        "h-auto min-h-14 whitespace-normal py-3 text-lg disabled:opacity-100",
        state === "right" && "border-success bg-success/10 text-success font-semibold",
        state === "wrong" && "border-destructive bg-destructive/10 text-destructive",
        state === "dim" && "text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

export function Feedback({ ok, children }: { ok: boolean | null; children?: React.ReactNode }) {
  if (ok === null) return <div className="min-h-7" />
  return (
    <div
      className={cn(
        "flex min-h-7 items-center justify-center gap-1.5 font-semibold",
        ok ? "text-success" : "text-destructive"
      )}
    >
      {ok ? <Check className="size-5" /> : <X className="size-5" />}
      {children}
    </div>
  )
}
