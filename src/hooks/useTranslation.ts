import en from '@/i18n/en.json'
import hi from '@/i18n/hi.json'
import { useMemo } from 'react'
import { useUiStore, type Locale } from '@/store/uiStore'

type Dictionary = Record<string, unknown>

const dictionaries: Record<Locale, Dictionary> = { en, hi }

function getValue(dictionary: Dictionary, key: string): string {
  const value = key.split('.').reduce<unknown>((current, segment) => {
    if (typeof current !== 'object' || current === null) return undefined
    return (current as Record<string, unknown>)[segment]
  }, dictionary)

  return typeof value === 'string' ? value : key
}

export function useTranslation() {
  const locale = useUiStore((state) => state.locale)
  const translate = useMemo(() => (key: string) => getValue(dictionaries[locale], key), [locale])

  return {
    locale,
    t: translate,
  }
}
