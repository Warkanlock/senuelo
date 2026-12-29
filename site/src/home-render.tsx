import { renderToString } from "react-dom/server"
import { Home } from "./home"

export const html = renderToString(<Home/>)
