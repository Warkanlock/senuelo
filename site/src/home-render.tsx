import { renderToStaticMarkup, renderToString } from "react-dom/server"
import { fields } from "./demo"
import { Lab } from "./lab"
import { Home } from "./home"
import { StorageFallback } from "./storage-static"

export const html = renderToString(<Home/>)
export const lab = renderToString(<Lab/>)
export const locations = renderToStaticMarkup(<StorageFallback/>)

export const presets = fields.map(({id,row,messageKey,field,worker,value,decoys})=>
  ({id,row,messageKey,field,worker,value,decoys}))
