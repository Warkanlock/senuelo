import { hydrateRoot } from "react-dom/client"
import { Guides } from "./guides"

hydrateRoot(document.getElementById("root")!, <Guides/>)

// Another page in the tab may have replaced or reset the sample while this
// document was frozen. Rehydrate from the current session before resuming.
window.addEventListener("pageshow",event=>{
  if (event.persisted) location.reload()
})
