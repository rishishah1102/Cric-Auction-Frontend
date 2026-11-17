import { createContext, useContext } from 'react'

export const CallContext = createContext(null)

// The room's call (see useCall). Null outside CallProvider.
export const useRoomCall = () => useContext(CallContext)
