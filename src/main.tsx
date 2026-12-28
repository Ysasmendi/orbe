import { createRoot } from "react-dom/client"
import App from "./App"
import { startOffline } from "./offline/store"
import "./style.css"
import "./ui/layers.css"
import "./ui/flight.css"
import "./ui/trace.css"
import "./ui/worlds.css"
import "./ui/invisible.css"
import "./ui/themes.css"
import "./ui/sky.css"
import "./ui/stories.css"
import "./ui/discover.css"
import "./ui/pilot.css"
import "./ui/first.css"
import "./ui/touch.css"
import "./ui/phone.css"
import { paletteVariables } from "./palette"

for (const [name, color] of Object.entries(paletteVariables))
  document.documentElement.style.setProperty(name, color)

createRoot(document.getElementById("root")!).render(<App />)
startOffline()
