import * as React from 'react'
import { Slot, Slottable } from '@radix-ui/react-slot'
import { cn } from '@/lib/utils'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive' | 'outline'
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'touch' | 'icon'
  asChild?: boolean
  loading?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant = 'primary', size = 'md', asChild = false, loading = false, disabled, children, ...props },
    ref,
  ) => {
    const Comp = asChild ? Slot : 'button'

    const baseStyles =
      'inline-flex items-center justify-center font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50'

    const variants = {
      primary:
        'rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground shadow-glow hover:bg-primary/90 hover:shadow-[0_0_30px_rgba(0,212,255,0.4)]',
      secondary: 'rounded-lg bg-secondary px-4 py-2 text-sm text-secondary-foreground hover:bg-secondary/80',
      ghost: 'rounded-lg px-4 py-2 text-sm hover:bg-accent hover:text-accent-foreground',
      destructive:
        'rounded-lg bg-destructive px-4 py-2 text-sm text-destructive-foreground shadow-[0_0_20px_rgba(239,68,68,0.3)] hover:bg-destructive/90 hover:shadow-[0_0_30px_rgba(239,68,68,0.4)]',
      outline:
        'rounded-lg border border-border bg-transparent px-4 py-2 text-sm hover:bg-accent hover:text-accent-foreground',
    }

    const sizes = {
      sm: 'h-8 px-3 text-xs',
      md: 'h-10 px-4 py-2 text-sm',
      lg: 'h-12 px-6 text-base',
      xl: 'h-14 px-8 text-lg',
      touch: 'min-h-16 rounded-xl px-8 text-lg',
      icon: 'h-10 w-10',
    }

    return (
      <Comp
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading}
        {...props}
      >
        {loading ? (
          <svg
            className="mr-2 h-4 w-4 animate-spin"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        ) : null}
        {asChild ? <Slottable>{children}</Slottable> : children}
      </Comp>
    )
  },
)
Button.displayName = 'Button'

export { Button }
