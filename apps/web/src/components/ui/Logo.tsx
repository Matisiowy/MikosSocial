interface LogoProps {
  compact?: boolean
}

export function Logo({ compact = false }: LogoProps) {
  return (
    <div className="flex items-center gap-3">
      <img
        src="/mikossocial.svg"
        alt="MikosSocial"
        className={compact ? 'h-10 w-10' : 'h-14 w-14'}
      />

      {!compact && (
        <span className="text-3xl font-bold tracking-tight text-[var(--brand)]">
          mikossocial.
        </span>
      )}
    </div>
  )
}
