import React from 'react'
import { cn } from '@/lib/utils'

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  hover?: boolean
  blur?: 'sm' | 'md' | 'lg' | 'xl'
}

export const GlassCard = React.forwardRef<HTMLDivElement, GlassCardProps>(
  ({ className, children, hover = true, blur = 'xl', ...props }, ref) => {
    const blurClasses = {
      sm: 'backdrop-blur-sm',
      md: 'backdrop-blur-md',
      lg: 'backdrop-blur-lg',
      xl: 'backdrop-blur-xl',
    }

    return (
      <div
        ref={ref}
        className={cn(
          blurClasses[blur],
          'relative overflow-hidden rounded-2xl border border-white/20',
          'bg-gradient-to-br from-white/10 via-white/5 to-transparent',
          'shadow-2xl shadow-black/5',
          'before:absolute before:inset-0 before:bg-gradient-to-br before:from-white/10 before:to-transparent before:opacity-50',
          className
        )}
        {...props}
      >
        <div className="relative z-10">{children}</div>
      </div>
    )
  }
)

GlassCard.displayName = 'GlassCard'