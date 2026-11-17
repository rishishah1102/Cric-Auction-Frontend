import { CallContext } from './call-context'
import { useCall } from './useCall'

// Holds the one call for the room so the dock, tiles and admin panel share it.
export default function CallProvider({ children }) {
  const call = useCall()
  return <CallContext.Provider value={call}>{children}</CallContext.Provider>
}
