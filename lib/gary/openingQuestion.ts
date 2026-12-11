// Fixed, deterministic — not model-authored — matching the master spec's exact wording (6.2).
// The first turn of any Gary session returns this without ever calling the LLM.
export const GARY_OPENING_QUESTION = 'What would you like help with today?';

// Toye (Dec 11, 2026): the first two choices cover getting found and getting more leads, and both
// go straight to Start Your Journey (see OPENING_HANDOFF_OPTIONS in buyingSignal.ts).
export const GARY_OPENING_OPTIONS = [
  'Getting found by the customers I want',
  'Getting more leads and new customers',
  'Saving time or reducing repetitive work',
  'Understanding how AI could help my business',
  'Improving my current software or workflows',
] as const;
