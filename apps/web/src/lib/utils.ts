import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// The UI type scale in index.css; without this, twMerge reads text-caption as a color
// and drops it next to text-ink.
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ['micro', 'caption', 'label', 'note'] } },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
