import { createContext, useContext, type ComponentProps, type ReactNode } from "react"
import { guidePages, type GuidePage } from "./guide-pages"

// Set on a page that holds one chapter.
export const OnlyGuide = createContext<GuidePage|undefined>(undefined)

export function GuideTitle({id,children}:{id?:string,children:ReactNode}) {
  return useContext(OnlyGuide) ? <h1 id={id}>{children}</h1> : <h2 id={id}>{children}</h2>
}

export function GuideSubheading(props:ComponentProps<"h2">) {
  return useContext(OnlyGuide) ? <h2 {...props} className="guide-subheading"/> : <h3 {...props}/>
}

export function GuidePageLink({id}:{id:GuidePage}) {
  if (useContext(OnlyGuide)) return null
  return <p className="guide-page-link"><a href={"./"+guidePages[id].file}>Open this guide on its own page</a></p>
}
