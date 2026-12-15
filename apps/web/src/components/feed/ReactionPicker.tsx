import { useState } from 'react'
import { ThumbsUp } from 'lucide-react'
import type { ReactionType } from '../../types/social'

const reactions: {
  type: ReactionType
  emoji: string
  label: string
}[] = [
  { type: 'LIKE', emoji: '👍', label: 'Lubię to' },
  { type: 'LOVE', emoji: '❤️', label: 'Super' },
  { type: 'HAHA', emoji: '😂', label: 'Haha' },
  { type: 'WOW', emoji: '😮', label: 'Wow' },
  { type: 'SAD', emoji: '😢', label: 'Przykro mi' },
  { type: 'ANGRY', emoji: '😡', label: 'Wrr' },
]

interface Props {
  selected: ReactionType | null
  disabled?: boolean
  onChange: (type: ReactionType | null) => void
}

export function ReactionPicker({
  selected,
  disabled,
  onChange,
}: Props) {
  const [open, setOpen] = useState(false)
  const current = reactions.find(r => r.type === selected)

  return (
    <div
      className="relative flex flex-1"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onKeyDown={event => {
        if (event.key === 'Escape') setOpen(false)
      }}
    >
      {open && !disabled && (
        <div className="absolute bottom-full left-0 z-30 pb-2">
          <div className="flex gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-2 shadow-xl">
            {reactions.map(reaction => (
              <button
                key={reaction.type}
                type="button"
                title={reaction.label}
                aria-label={reaction.label}
                aria-pressed={selected === reaction.type}
                onClick={() => {
                  onChange(
                    selected === reaction.type
                      ? null
                      : reaction.type,
                  )
                  setOpen(false)
                }}
                className="rounded-full p-1 text-2xl transition-transform hover:scale-125"
              >
                {reaction.emoji}
              </button>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        disabled={disabled}
        aria-pressed={!!selected}
        onClick={() => {
          onChange(selected ? null : 'LIKE')
          setOpen(false)
        }}
        className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-3 text-sm font-semibold hover:bg-[var(--surface-hover)] ${
          selected
            ? 'text-[var(--brand)]'
            : 'text-[var(--muted)]'
        }`}
      >
        {current
          ? <span className="text-xl">{current.emoji}</span>
          : <ThumbsUp size={20} />}

        {current?.label ?? 'Lubię to'}
      </button>

      <button
        type="button"
        disabled={disabled}
        aria-label="Wybierz reakcję"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="rounded-lg px-2 text-[var(--muted)] hover:bg-[var(--surface-hover)]"
      >
        ▾
      </button>
    </div>
  )
}
