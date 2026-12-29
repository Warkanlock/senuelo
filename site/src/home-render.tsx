import { renderToStaticMarkup, renderToString } from "react-dom/server"
import { Home } from "./home"
import { StorageMap } from "./storage-map"

export const html = renderToString(<Home/>)
export const locations = renderToStaticMarkup(<StorageMap standalone/>)
