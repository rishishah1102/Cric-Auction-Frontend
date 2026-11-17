import { useMatches } from 'react-router'

// 'none' when the matched route opts out of the shell chrome (the live room).
export default function useChrome() {
  return useMatches().some((m) => m.handle?.chrome === 'none') ? 'none' : 'full'
}
