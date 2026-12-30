import { hydrateRoot } from "react-dom/client"
import { App } from "./app"

// Keep bookmarks to the former FAQ and charts working.
function followGuideLink() {
  const {hash} = location
  if (!/^#(?:limits|benchmarks|decoy-costs|workloads)$/.test(hash)) return false
  location.replace("./guides.html" + (hash==="#limits" ? "#faq" : hash))
  return true
}

if (!followGuideLink()) {
  hydrateRoot(document.getElementById("root")!, <App/>)
  window.addEventListener("hashchange",followGuideLink)
}
