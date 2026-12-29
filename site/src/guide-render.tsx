import { renderToString } from "react-dom/server"
import { Guides } from "./guides"

export const html = renderToString(<Guides/>)
