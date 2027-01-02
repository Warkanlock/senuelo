import { hydrateRoot } from "react-dom/client"
import { Guides } from "./guides"
import { isGuidePage } from "./guide-pages"

const root = document.getElementById("root")!
const {guide} = root.dataset
hydrateRoot(root, <Guides only={isGuidePage(guide) ? guide : undefined}/>)

// Another page in the tab may have replaced or reset the sample while this
// document was frozen. Rehydrate from the current session before resuming.
window.addEventListener("pageshow",event=>{
  if (event.persisted) location.reload()
})
