import * as React from 'react'
import * as TabsPrimitive from '@radix-ui/react-tabs'
import { cn } from '@/lib/utils'

// The selected tab, so a trigger knows whether it is the active one (see TabsTrigger).
const ActiveTabContext = React.createContext<string | undefined>(undefined)

// Whether the content around is on screen: kept-mounted tabs are hidden, and portals out of them must know.
const TabShownContext = React.createContext(true)
const useIsTabShown = () => React.useContext(TabShownContext)

function Tabs({
  className,
  value,
  defaultValue,
  onValueChange,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  const [inner, setInner] = React.useState(defaultValue)
  const active = value ?? inner
  return (
    <ActiveTabContext.Provider value={active}>
      <TabsPrimitive.Root
        data-slot='tabs'
        className={cn('flex flex-col gap-2', className)}
        value={value}
        defaultValue={defaultValue}
        onValueChange={(next) => {
          setInner(next)
          onValueChange?.(next)
        }}
        {...props}
      />
    </ActiveTabContext.Provider>
  )
}

function TabsList({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot='tabs-list'
      className={cn(
        // max-w-full + overflow-x-auto: a long row of tabs scrolls inside its own box instead of running over the page (ADM-33).
        'inline-flex h-9 w-fit max-w-full items-center justify-start overflow-x-auto rounded-lg bg-muted p-[3px] text-muted-foreground',
        className
      )}
      {...props}
    />
  )
}

function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  // Radix points aria-controls at the panel of every tab, but the panel of an inactive tab is not in the page, which
  // accessibility checkers report as a broken reference. Only the active tab keeps it, and not even that when the tabs
  // are used as a plain switch with no panel for it (ADM-37).
  const active = React.useContext(ActiveTabContext)
  const inactive = active !== undefined && active !== props.value
  const ref = React.useRef<HTMLButtonElement>(null)
  React.useEffect(() => {
    const button = ref.current
    const panelId = button?.getAttribute('aria-controls')
    if (button && panelId && !document.getElementById(panelId)) button.removeAttribute('aria-controls')
  })
  return (
    <TabsPrimitive.Trigger
      ref={ref}
      data-slot='tabs-trigger'
      {...(inactive ? { 'aria-controls': undefined } : {})}
      className={cn(
        "inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center gap-1.5 rounded-md border border-transparent px-2 py-1 text-sm font-medium whitespace-nowrap text-foreground transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:shadow-sm dark:text-muted-foreground dark:data-[state=active]:border-input dark:data-[state=active]:bg-input/30 dark:data-[state=active]:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({
  className,
  keepMounted,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content> & {
  /** Keeps the content (and anything typed in it) while another tab is shown (ADM-14); hidden, not removed. */
  keepMounted?: boolean
}) {
  const parentShown = useIsTabShown()
  const active = React.useContext(ActiveTabContext)
  return (
    <TabShownContext.Provider value={parentShown && (active === undefined || active === props.value)}>
      <TabsPrimitive.Content
        data-slot='tabs-content'
        className={cn('flex-1 outline-none', keepMounted && 'data-[state=inactive]:hidden', className)}
        {...(keepMounted ? { forceMount: true as const } : {})}
        {...props}
      />
    </TabShownContext.Provider>
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, useIsTabShown }
