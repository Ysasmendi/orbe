import { createRoot } from "react-dom/client"
import App from "./App"
import { startOffline } from "./offline/store"
import "./style.css"
import "./ui/layers.css"
import "./ui/flight.css"
import "./ui/trace.css"
import "./ui/worlds.css"
import "./ui/sky.css"
import "./ui/stories.css"
import "./ui/discover.css"
import "./ui/touch.css"
import "./ui/first.css"

createRoot(document.getElementById("root")!).render(<App />)
startOffline()
