import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import App from "./App"
import "./index.css"

// 深色模式：跟隨 data-theme（若有設定），否則跟隨系統
const root = document.documentElement
const media = matchMedia("(prefers-color-scheme: dark)")
const applyTheme = () => {
  const t = root.dataset.theme
  root.classList.toggle("dark", t ? t === "dark" : media.matches)
}
applyTheme()
media.addEventListener("change", applyTheme)
new MutationObserver(applyTheme).observe(root, { attributes: true, attributeFilter: ["data-theme"] })

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
