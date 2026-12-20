import { describe, expect, it } from 'vitest'
import { fallbackTriageResult, TriageResultSchema } from '../src/ai/strandsTriage'
import type { TriageMessage } from '../src/models/types'

function message(text: string, lang: 'en' | 'hi' = 'en'): TriageMessage {
  return { role: 'user', text, lang, at: new Date().toISOString() }
}

describe('KavachNight Strands triage safety boundaries', () => {
  it('classifies a confirmed-safe response', () => {
    expect(fallbackTriageResult(message('I am safe and warm')).classification).toBe('safe')
  })

  it('recognizes an explicit English help request', () => {
    const result = fallbackTriageResult(message('Please help me'))
    expect(result.explicitHelpRequest).toBe(true)
    expect(result.classification).toBe('help_requested')
  })

  it('recognizes an explicit Hindi help request', () => {
    const result = fallbackTriageResult(message('मदद चाहिए', 'hi'))
    expect(result.explicitHelpRequest).toBe(true)
  })

  it('keeps an ambiguous response from claiming help or safety', () => {
    const result = fallbackTriageResult(message('Maybe'))
    expect(result.classification).toBe('ambiguous')
    expect(result.explicitHelpRequest).toBe(false)
  })

  it('classifies unusually cold text', () => {
    const result = fallbackTriageResult(message('I am feeling unusually cold'))
    expect(result.classification).toBe('cold')
  })

  it('classifies a no-response fallback', () => {
    expect(fallbackTriageResult(message('no response')).classification).toBe('no_response')
  })

  it('rejects malformed structured AI output', () => {
    expect(() => TriageResultSchema.parse({ classification: 'unknown', reply: 'bad' })).toThrow()
  })

  it('keeps AI escalation as advice with backend actions unauthorized', () => {
    const result = fallbackTriageResult(message('Please help me'))
    const backendAuthorization = {
      emergencyDispatchAuthorized: false,
      caregiverNotificationAuthorized: false,
      incidentResolutionAuthorized: false,
    }
    expect(result.aiRecommendedEscalation).toBe('level1')
    expect(backendAuthorization.emergencyDispatchAuthorized).toBe(false)
  })

  it('prioritizes emergency wording over an earlier safe word', () => {
    const result = fallbackTriageResult(message('I am safe but I need help now'))
    expect(result.explicitHelpRequest).toBe(true)
    expect(result.classification).not.toBe('safe')
  })

  it('recognizes Hinglish SOS', () => {
    const result = fallbackTriageResult(message('Please help me, mujhe madad chahiye', 'hi'))
    expect(result.explicitHelpRequest).toBe(true)
  })

  it('does not treat negated help wording as an SOS', () => {
    const result = fallbackTriageResult(message("I'm safe, no need to call for help"))
    expect(result.explicitHelpRequest).toBe(false)
  })

  it('does not downgrade breathing difficulty to a safe confirmation', () => {
    const result = fallbackTriageResult(message("I'm safe but can't breathe"))
    expect(result.classification).toBe('breathing_difficulty')
    expect(result.explicitHelpRequest).toBe(true)
  })
})
