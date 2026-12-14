interface AvatarProps {
  name: string
  src?: string | null
  size?: number
}

export function Avatar({
  name,
  src,
  size = 40,
}: AvatarProps) {
  return (
    <div
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--brand)] font-bold text-white"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {src ? (
        <img
          src={src}
          alt={name}
          className="h-full w-full object-cover"
        />
      ) : (
        name.trim().charAt(0).toUpperCase() || 'M'
      )}
    </div>
  )
}
