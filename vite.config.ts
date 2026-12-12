import path from "node:path"
import { defineConfig, type Plugin } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

// 把 JS / CSS 直接內嵌進 index.html，輸出單一檔案：
// 這樣直接雙擊打開（file://）或放在沙盒框架裡都能顯示
function singleFile(): Plugin {
  return {
    name: "single-file",
    enforce: "post",
    generateBundle(_, bundle) {
      const html = bundle["index.html"]
      if (!html || html.type !== "asset") return
      let src = String(html.source)
      for (const [name, chunk] of Object.entries(bundle)) {
        if (chunk.type === "chunk" && name.endsWith(".js")) {
          const code = chunk.code.replace(/<\/script/gi, "<\\/script")
          src = src.replace(
            new RegExp(`<script[^>]*src="\\./${name.replace(/[.]/g, "\\.")}"[^>]*></script>`),
            () => ""
          )
          // 放在 body 最後，確保 #root 已存在
          src = src.replace("</body>", () => `<script type="module">${code}</script>\n</body>`)
          delete bundle[name]
        } else if (chunk.type === "asset" && name.endsWith(".css")) {
          src = src.replace(
            new RegExp(`<link[^>]*href="\\./${name.replace(/[.]/g, "\\.")}"[^>]*>`),
            () => `<style>${String(chunk.source)}</style>`
          )
          delete bundle[name]
        }
      }
      html.source = src
    },
  }
}

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), singleFile()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
  build: { assetsInlineLimit: 100_000_000, cssCodeSplit: false, modulePreload: false },
})
