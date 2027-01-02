import { hydrateRoot } from "react-dom/client"
import { Home } from "./home"

// Keep old links from the README, wiki and bookmarked language examples usable.
function followLegacyLink() {
  const {hash} = location
  if (hash==="#when" || hash==="#key-lookup" || /^#case-(order|alert|deploy|supplier|member|integration)$/.test(hash)) {
    location.replace("./lab.html"+hash)
    return true
  }
  if (!/^#(?:benchmarks|workloads|decoy-costs|store-keys|value-rows|row-costs|use-cases|workflow-(?:order|deploy|alert|member|supplier|integration)|flow|slots|bytes|start-(?:javascript|python|rust|shell|c|sqlite|postgresql))$/.test(hash)) return false
  location.replace("./guides.html" + hash)
  return true
}

if (!followLegacyLink()) {
  hydrateRoot(document.getElementById("root")!, <Home/>)
  window.addEventListener("hashchange", followLegacyLink)
}
