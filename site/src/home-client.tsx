import { hydrateRoot } from "react-dom/client"
import { Home } from "./home"

// Keep old links from the README, wiki and bookmarked language examples usable.
function followLegacyLink() {
  const {hash} = location
  if (/^#(?:benchmarks|workloads|decoy-costs|store-keys)$/.test(hash)) location.replace("./guides.html" + hash)
  else if (/^#(?:use-cases|flow|slots|bytes|start-(?:javascript|python|rust|shell|c|sqlite|postgresql))$/.test(hash)) location.replace("./explorer.html" + hash)
  else return false
  return true
}

if (!followLegacyLink()) {
  hydrateRoot(document.getElementById("root")!, <Home/>)
  window.addEventListener("hashchange", followLegacyLink)
}
