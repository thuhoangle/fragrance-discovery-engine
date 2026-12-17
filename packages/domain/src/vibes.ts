// Curated mood words → the engine accords that carry them (M6 slice ④). Reviewed
// like NOTE_ACCORD_MAP: every target is an engine accord token, checked by a test.
// A vibe only ever adds "more" adjustments, strongest-fitting accord first.

export const VIBE_ACCORDS: Readonly<Record<string, readonly string[]>> = {
  // dark and deep
  mysterious: ['smoky', 'resinous', 'oriental'],
  dark: ['smoky', 'woody', 'resinous'],
  moody: ['smoky', 'woody', 'resinous'],
  edgy: ['smoky', 'woody'],
  bold: ['oriental', 'resinous', 'smoky'],
  intense: ['oriental', 'resinous', 'smoky'],
  rich: ['oriental', 'gourmand', 'resinous'],
  opulent: ['oriental', 'resinous', 'floral'],
  exotic: ['oriental', 'fruity'],
  // warm and soft
  warm: ['resinous', 'oriental', 'sweet'],
  cozy: ['gourmand', 'creamy', 'resinous'],
  cosy: ['gourmand', 'creamy', 'resinous'],
  comforting: ['creamy', 'gourmand', 'powdery'],
  soft: ['powdery', 'creamy'],
  dreamy: ['powdery', 'floral', 'sweet'],
  // close to skin
  sexy: ['animal', 'oriental', 'sweet'],
  seductive: ['animal', 'oriental', 'sweet'],
  sensual: ['animal', 'oriental', 'creamy'],
  // polished
  romantic: ['floral', 'powdery', 'sweet'],
  elegant: ['floral', 'powdery', 'chypre'],
  sophisticated: ['chypre', 'woody', 'powdery'],
  classy: ['chypre', 'powdery', 'woody'],
  vintage: ['chypre', 'powdery', 'animal'],
  // clean and bright
  clean: ['fresh', 'citrus', 'animal'],
  crisp: ['green', 'citrus', 'fresh'],
  bright: ['citrus', 'fresh'],
  sunny: ['citrus', 'fruity', 'floral'],
  zesty: ['citrus'],
  uplifting: ['citrus', 'fresh'],
  energetic: ['citrus', 'fresh', 'aquatic'],
  sporty: ['aquatic', 'fresh', 'citrus'],
  breezy: ['aquatic', 'fresh'],
  airy: ['fresh', 'aquatic'],
  rainy: ['aquatic', 'green'],
  // playful
  playful: ['fruity', 'sweet', 'citrus'],
  fun: ['fruity', 'sweet'],
  youthful: ['fruity', 'fresh', 'sweet'],
  juicy: ['fruity'],
  tropical: ['fruity', 'aquatic', 'sweet'],
  // natural
  earthy: ['woody', 'green'],
  natural: ['green', 'woody'],
  herbal: ['green', 'fougere'],
  calm: ['green', 'woody', 'powdery'],
  relaxing: ['fougere', 'green', 'creamy'],
}
