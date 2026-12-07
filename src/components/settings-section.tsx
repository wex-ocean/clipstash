import type { ReactNode } from "react"

interface SettingsSectionProps {
  title: string
  description?: string
  children: ReactNode
}

export function SettingsSection({
  title,
  description,
  children
}: SettingsSectionProps) {
  return (
    <section className="space-y-2">
      <div>
        <h2 className="text-[13px] font-semibold text-primary">{title}</h2>
        {description ? (
          <p className="mt-0.5 text-[12px] text-secondary">{description}</p>
        ) : null}
      </div>
      <div className="divide-y divide-border-subtle rounded-lg border border-border-subtle bg-surface">
        {children}
      </div>
    </section>
  )
}
