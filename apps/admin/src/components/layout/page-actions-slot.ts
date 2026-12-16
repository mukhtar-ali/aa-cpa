import { createContext } from 'react'

/** The action area of the page's title row. `undefined` means there is no title row around. */
export const PageActionsSlot = createContext<HTMLElement | null | undefined>(undefined)
