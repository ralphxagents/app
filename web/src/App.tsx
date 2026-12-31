import {LiveProvider} from "./Live"
import SwitchboardFolioTemplate from "@/components/ui/switchboard-folio-template"

export default function App() {
  return <LiveProvider><SwitchboardFolioTemplate height="100svh" /></LiveProvider>
}
