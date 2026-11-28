import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/providers/LanguageProvider'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-accent text-[#04211D] hover:bg-accent-soft',
        secondary: 'border border-border bg-surface-raised text-ink hover:bg-white/[0.06]',
        outline: 'border border-border-strong bg-transparent text-ink hover:bg-white/[0.05]',
        ghost: 'text-ink-muted hover:bg-white/[0.06] hover:text-ink',
        danger: 'bg-danger text-white hover:bg-danger/90',
        destructive: 'bg-danger/10 text-danger border border-danger/30 hover:bg-danger/20',
        link: 'text-accent underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-3.5',
        sm: 'h-8 px-2.5 text-xs',
        lg: 'h-10 px-5',
        icon: 'h-9 w-9',
        'icon-sm': 'h-8 w-8',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, children, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    const { t } = useLanguage()
    const translateChild = (child: React.ReactNode): React.ReactNode => {
      if (typeof child === 'string') return t(child)
      if (Array.isArray(child)) return child.map(translateChild)
      if (!React.isValidElement(child)) return child
      return child.props.children === undefined
        ? child
        : React.cloneElement(child, undefined, translateChild(child.props.children))
    }
    const translatedChildren = asChild && React.isValidElement(children)
      ? translateChild(children)
      : React.Children.map(children, translateChild)
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props}>
        {translatedChildren}
      </Comp>
    )
  },
)
Button.displayName = 'Button'

export { Button, buttonVariants }
