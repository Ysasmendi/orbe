import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"

export default defineConfig({
  base: "./",
  plugins: [react()],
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
            { name: "three-core", test: /three\.core\.js$/ },
            { name: "three-webgl", test: /three\.module\.js$/ },
          ],
        },
      },
    },
  },
})
