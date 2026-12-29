import { hydrateRoot } from "react-dom/client"
import { Guides } from "./guides"

hydrateRoot(document.getElementById("root")!, <Guides/>)
