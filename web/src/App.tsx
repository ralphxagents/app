import Desk from "./Desk"
import {LiveProvider} from "./Live"
import SwitchboardFolioTemplate from "@/components/ui/switchboard-folio-template"

export default function App() {
  if(location.pathname.replace(/\/$/,"")==="/app"||location.hostname==="app.ralphxagents.com")return <Desk/>
  return <LiveProvider><SwitchboardFolioTemplate height="100svh" /></LiveProvider>
}
