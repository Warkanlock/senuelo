import { hydrateRoot } from "react-dom/client"
import { Home } from "./home"

// Keep old links from the README, wiki and bookmarked language examples usable.
function followExplorerLink() {
  if (!/^#(?:use-cases|flow|slots|bytes|benchmarks|workloads|decoy-costs|start-(?:javascript|python|rust|shell|c|sqlite|postgresql))$/.test(location.hash)) return false
  location.replace("./explorer.html" + location.hash)
  return true
}

if (!followExplorerLink()) {
  hydrateRoot(document.getElementById("root")!, <Home/>)
  window.addEventListener("hashchange", followExplorerLink)
}
