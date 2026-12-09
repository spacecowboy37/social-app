import {useCallback, useContext, useMemo, useRef, useState} from 'react'

import {useGoogleTranslate} from '#/lib/hooks/useGoogleTranslate'
import {usePdsClient, useSession} from '#/state/session'
import {ForYouApiError, fyTranslatePost} from '#/foryou/api'
import {Context} from './context'
import {
  type ContextType,
  type TranslationFunctionParams,
  type TranslationOptions,
  type TranslationState,
} from './types'

export * from './types'
export * from './utils'

export function useTranslate({key, forceGoogleTranslate}: TranslationOptions) {
  const context = useContext(Context)
  if (!context) {
    throw new Error(
      'useTranslate must be used within a TranslateOnDeviceProvider',
    )
  }

  const translate = useCallback(
    async (params: TranslationFunctionParams) => {
      return context.translate(
        {
          ...params,
        },
        {
          key,
          forceGoogleTranslate,
        },
      )
    },
    [key, forceGoogleTranslate, context],
  )

  const clearTranslation = useCallback(() => {
    return context.clearTranslation(key)
  }, [key, context])

  return {
    translationState: context.translationState[key] ?? {
      status: 'idle' as const,
    },
    translate,
    clearTranslation,
  }
}

export function Provider({children}: React.PropsWithChildren<unknown>) {
  const googleTranslate = useGoogleTranslate()
  const {hasSession} = useSession()
  const pdsClient = usePdsClient()
  const [translationState, setTranslationState] = useState<
    Record<string, TranslationState>
  >({})
  const cacheRef = useRef<
    Map<
      string,
      {
        translatedText: string
        sourceLanguage: string
        targetLanguage: string
      }
    >
  >(new Map())

  const acquireTranslation = useCallback((_key: string) => {
    return () => {}
  }, [])

  const clearTranslation = useCallback((key: string) => {
    setTranslationState(prev => {
      if (!prev[key]) return prev
      const next = {...prev}
      delete next[key]
      return next
    })
  }, [])

  const translate = useCallback<ContextType['translate']>(
    async (
      {
        text,
        expectedTargetLanguage,
        expectedSourceLanguage,
        forceGoogleTranslate: paramForceGoogle,
      },
      {key, forceGoogleTranslate: optForceGoogle},
    ) => {
      const useGoogle =
        Boolean(paramForceGoogle || optForceGoogle) || !hasSession
      if (useGoogle) {
        await googleTranslate(
          text,
          expectedTargetLanguage,
          expectedSourceLanguage,
        )
        return
      }

      const targetLang = expectedTargetLanguage || 'en'
      const cacheKey = `${key}|${targetLang}`
      const cached = cacheRef.current.get(cacheKey)
      if (cached) {
        setTranslationState(prev => ({
          ...prev,
          [key]: {
            status: 'success',
            translatedText: cached.translatedText,
            sourceLanguage: cached.sourceLanguage,
            targetLanguage: cached.targetLanguage,
          },
        }))
        return
      }

      setTranslationState(prev => ({
        ...prev,
        [key]: {status: 'loading'},
      }))

      try {
        const res = await fyTranslatePost(pdsClient, {
          uri: key.startsWith('at://') ? key : undefined,
          text,
          targetLang,
        })
        if (!res.translatedText) {
          throw new Error('Could not translate this post right now.')
        }
        const entry = {
          translatedText: res.translatedText,
          sourceLanguage: res.sourceLang || expectedSourceLanguage || 'auto',
          targetLanguage: res.targetLang || targetLang,
        }
        cacheRef.current.set(cacheKey, entry)
        setTranslationState(prev => ({
          ...prev,
          [key]: {
            status: 'success',
            ...entry,
          },
        }))
      } catch (err) {
        const message =
          err instanceof ForYouApiError &&
          err.code === 'TurboSubscriptionRequired'
            ? 'Inline AI translation is a For You Turbo perk ($5/mo at foryou.club/turbo).'
            : err instanceof Error
              ? err.message
              : 'Could not translate this post right now.'
        setTranslationState(prev => ({
          ...prev,
          [key]: {
            status: 'error',
            message,
          },
        }))
      }
    },
    [hasSession, pdsClient, googleTranslate],
  )

  const ctx = useMemo(
    () => ({acquireTranslation, clearTranslation, translate, translationState}),
    [acquireTranslation, clearTranslation, translate, translationState],
  )

  return <Context.Provider value={ctx}>{children}</Context.Provider>
}
