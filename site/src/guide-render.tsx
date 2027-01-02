import { renderToString } from "react-dom/server"
import { Guides } from "./guides"
import { guidePages, type GuidePage } from "./guide-pages"

export const html = renderToString(<Guides/>)
export const pages = (Object.keys(guidePages) as GuidePage[]).map(id=>({
  id, ...guidePages[id], html:renderToString(<Guides only={id}/>)
}))
