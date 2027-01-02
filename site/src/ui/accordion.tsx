// shadcn/ui New York accordion. See shadcn-LICENSE.
import type { ComponentProps, ElementType } from "react"
import * as AccordionPrimitive from "@radix-ui/react-accordion"
import { CaretDownIcon } from "@phosphor-icons/react/ssr"

export function Accordion(props: ComponentProps<typeof AccordionPrimitive.Root>) {
  return <AccordionPrimitive.Root data-slot="accordion" {...props} />
}

export function AccordionItem(props: ComponentProps<typeof AccordionPrimitive.Item>) {
  return <AccordionPrimitive.Item data-slot="accordion-item" {...props} />
}

export function AccordionTrigger({children, heading:Heading = "h3", ...props}:
  ComponentProps<typeof AccordionPrimitive.Trigger> & {heading?:ElementType}) {
  return <AccordionPrimitive.Header asChild>
    <Heading>
      <AccordionPrimitive.Trigger data-slot="accordion-trigger" {...props}>
        {children}
        <CaretDownIcon aria-hidden="true" size={18} />
      </AccordionPrimitive.Trigger>
    </Heading>
  </AccordionPrimitive.Header>
}

export function AccordionContent({children, ...props}: ComponentProps<typeof AccordionPrimitive.Content>) {
  return <AccordionPrimitive.Content data-slot="accordion-content" {...props}>
    <div>{children}</div>
  </AccordionPrimitive.Content>
}
