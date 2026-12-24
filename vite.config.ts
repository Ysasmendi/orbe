import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import { languages } from "./tools/languages.ts"
import { offline } from "./tools/offline.ts"
import { previewPages } from "./tools/previews.ts"

export default defineConfig({
  base: "./",
  plugins: [react(), previewPages(), languages(), offline()],
  build: {
    target: "es2022",
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "react", test: /node_modules[\\/](?:react|react-dom|scheduler)[\\/]/ },
            {
              name: "history",
              test: /src[\\/](?:epochs\.ts|stories[\\/](?:antiquity|empires|america|model|sources)\.ts)$/,
            },
            { name: "icons", test: /node_modules[\\/]lucide-react[\\/]/ },
            { name: "three-core", test: /three\.core\.js$/ },
            { name: "three-webgl", test: /three\.module\.js$/ },
          ],
        },
      },
    },
  },
})
