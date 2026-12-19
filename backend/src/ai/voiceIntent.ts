import type { TriageAgentResult } from './strandsTriage'

const NEGATED_EMERGENCY = /\b(?:do not|don't|dont|no need to|not)\b.{0,30}\b(?:call|send|emergency|ambulance|help|sos)\b|(?:मदद नहीं चाहिए|एम्बुलेंस मत|आपातकालीन सहायता नहीं)/i
const URGENT_PHRASES =
  /\bsos\b|\bcall (?:an? )?(?:ambulance|emergency services|911|112)\b|\bneed emergency help\b|\bhelp me now\b|\bsend help\b|\bi need help\b|can't breathe|cannot breathe|difficulty breathing|shortness of breath|trouble breathing|सांस नहीं ले पा|सांस लेने में तकलीफ|दम घुट|मदद भेजें|मुझे मदद चाहिए|आपातकालीन सहायता|एम्बुलेंस/i

export function isUrgentVoiceRequest(text: string): boolean {
  return !NEGATED_EMERGENCY.test(text) && URGENT_PHRASES.test(text)
}

export function isExplicitSafeConfirmation(text: string): boolean {
  const normalized = text.trim().toLowerCase()
  if (/\bnot safe\b|\bunsafe\b|\bnot okay\b|\bnot ok\b|सुरक्षित नहीं|ठीक नहीं/.test(normalized)) return false
  return /^(i am |i'm |we are |we're )?(safe|okay|ok|fine|warm and safe)\b|^(मैं )?(सुरक्षित हूं|ठीक हूं|मैं ठीक हूं)/.test(
    normalized,
  )
}

export function getVoiceRiskClassification(
  result: TriageAgentResult,
): 'safe' | 'needs_clarification' | 'distress' | 'unwell' | 'no_response' {
  switch (result.classification) {
    case 'safe':
      return 'safe'
    case 'ambiguous':
      return 'needs_clarification'
    case 'no_response':
      return 'no_response'
    case 'unwell':
    case 'breathing_difficulty':
      return 'unwell'
    default:
      return result.explicitHelpRequest ? 'distress' : 'needs_clarification'
  }
}
