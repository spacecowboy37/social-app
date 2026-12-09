import {createContext, useCallback, useContext, useMemo, useState} from 'react'

export type ForYouModalTab = 'also-liked' | 'explain'

export type ForYouModalState = {
  open: boolean
  tab: ForYouModalTab
  postUrl: string
  history: Array<{tab: ForYouModalTab; postUrl: string}>
}

type ForYouModalContextValue = {
  state: ForYouModalState
  openAlsoLiked: (postUrl: string) => void
  openExplain: (postUrl: string) => void
  pushPost: (postUrl: string, tab?: ForYouModalTab) => void
  goBack: () => void
  setTab: (tab: ForYouModalTab) => void
  close: () => void
}

const initialState: ForYouModalState = {
  open: false,
  tab: 'also-liked',
  postUrl: '',
  history: [],
}

const ForYouModalContext = createContext<ForYouModalContextValue | null>(null)

export function ForYouModalProvider({children}: {children: React.ReactNode}) {
  const [state, setState] = useState<ForYouModalState>(initialState)

  const openAlsoLiked = useCallback((postUrl: string) => {
    setState({open: true, tab: 'also-liked', postUrl, history: []})
  }, [])

  const openExplain = useCallback((postUrl: string) => {
    setState({open: true, tab: 'explain', postUrl, history: []})
  }, [])

  const pushPost = useCallback(
    (postUrl: string, tab: ForYouModalTab = 'also-liked') => {
      setState(prev => ({
        open: true,
        tab,
        postUrl,
        history: prev.postUrl
          ? [...prev.history, {tab: prev.tab, postUrl: prev.postUrl}]
          : prev.history,
      }))
    },
    [],
  )

  const goBack = useCallback(() => {
    setState(prev => {
      if (!prev.history.length) return prev
      const nextHistory = prev.history.slice(0, -1)
      const last = prev.history[prev.history.length - 1]
      return {
        open: true,
        tab: last.tab,
        postUrl: last.postUrl,
        history: nextHistory,
      }
    })
  }, [])

  const setTab = useCallback((tab: ForYouModalTab) => {
    setState(prev => ({...prev, tab}))
  }, [])

  const close = useCallback(() => {
    setState(prev => ({...prev, open: false}))
  }, [])

  const value = useMemo(
    () => ({
      state,
      openAlsoLiked,
      openExplain,
      pushPost,
      goBack,
      setTab,
      close,
    }),
    [state, openAlsoLiked, openExplain, pushPost, goBack, setTab, close],
  )

  return (
    <ForYouModalContext.Provider value={value}>
      {children}
    </ForYouModalContext.Provider>
  )
}

export function useForYouModal(): ForYouModalContextValue {
  const ctx = useContext(ForYouModalContext)
  if (!ctx) {
    throw new Error('useForYouModal must be used within ForYouModalProvider')
  }
  return ctx
}
