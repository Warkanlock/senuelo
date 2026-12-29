import { renderToStaticMarkup, renderToString } from "react-dom/server"
import { Home } from "./home"
import { StorageFallback } from "./storage-static"

export const html = renderToString(<Home/>)
export const locations = renderToStaticMarkup(<StorageFallback/>)
