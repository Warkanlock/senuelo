// shadcn/ui New York button, with the guide's own data-slot styles.
import type { ComponentProps } from "react"
import { Slot } from "@radix-ui/react-slot"

type ButtonProps = ComponentProps<"button"> & {
  asChild?: boolean
  variant?: "default" | "outline" | "ghost"
}

export function Button({ asChild, variant = "default", ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button"
  return <Comp data-slot="button" data-variant={variant} {...props}/>
}
