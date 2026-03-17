const baseUserNames = [
  'Nyx',
  'Cipher',
  'Kairo',
  'Vanta',
  'Riven',
  'Nova',
  'Juno',
  'Onyx',
  'Blair',
  'Astra',
  'Rune',
  'Sable',
  'Echo',
  'Vex',
  'Lux',
]

export const replySnippets = [
  'Got you.',
  'Say less.',
  'That’s wild.',
  'Okay… I’m listening.',
  'Send the details.',
  'Encrypted vibes only.',
  'Give me 10 seconds.',
  'I’m here.',
  'Copy that.',
  'No screenshots.',
]

export function makeId(prefix) {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return `${prefix}_${crypto.randomUUID()}`
  return `${prefix}_${Math.random().toString(16).slice(2)}${Date.now().toString(16)}`
}

export function makeAvatar(seed) {
  const safe = encodeURIComponent(seed)
  return `https://api.dicebear.com/8.x/identicon/svg?seed=${safe}`
}

export function makeLobbyUsers() {
  const shuffled = [...baseUserNames].sort(() => Math.random() - 0.5)
  return shuffled.slice(0, 10).map((name, idx) => ({
    id: `u_${idx}_${name.toLowerCase()}`,
    name,
    avatarUrl: makeAvatar(name),
    status: idx % 4 === 0 ? 'away' : idx % 5 === 0 ? 'busy' : 'online',
  }))
}
