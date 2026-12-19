import type { LucideIcon } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { cn } from '@/lib/utils'

interface NavItemProps {
  to: string
  label: string
  icon: LucideIcon
  collapsed?: boolean
  badge?: number
  className?: string
  onClick?: () => void
}

export function NavItem({ to, label, icon: Icon, collapsed = false, badge, className, onClick }: NavItemProps) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        cn(
          'relative flex items-center gap-3 overflow-hidden rounded-xl px-3 py-3 text-sm font-medium text-muted-foreground transition-colors',
          isActive && 'border border-primary/20 bg-primary/10 text-primary shadow-[0_0_20px_rgba(47,107,255,.12)]',
          !isActive && 'hover:bg-elevated/70 hover:text-foreground',
          collapsed && 'justify-center',
          className,
        )
      }
      aria-label={collapsed ? label : undefined}
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <span
              className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-primary shadow-[0_0_14px_rgba(47,107,255,.9)]"
              aria-hidden="true"
            />
          )}
          <Icon className="size-5 shrink-0" aria-hidden="true" />
          {!collapsed && <span>{label}</span>}
          {!collapsed && badge !== undefined && (
            <span className="ml-auto rounded-full bg-danger/15 px-2 py-0.5 text-xs text-danger">{badge}</span>
          )}
        </>
      )}
    </NavLink>
  )
}
