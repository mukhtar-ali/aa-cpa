import React from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useT } from '@/i18n/use-t'

export interface SortableItemBase {
  id: string
}

export interface SortableListProps<T extends SortableItemBase> {
  items: T[]
  onReorder: (newIds: string[], reorderedItems: T[]) => void
  renderItem: (item: T, index: number) => React.ReactNode
}

/**
 * A list that can be put in order by dragging a row by its handle, with the keyboard (focus the handle, Space, arrow
 * keys, Space), or with the up/down buttons. Before ADM-28 only the buttons worked: the handle was just a picture.
 */
export function SortableList<T extends SortableItemBase>({ items, onReorder, renderItem }: SortableListProps<T>) {
  const sensors = useSensors(
    // A few pixels of movement before a drag starts, so clicking the handle or a button is not a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const emit = (next: T[]) =>
    onReorder(
      next.map((i) => i.id),
      next
    )

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = items.findIndex((i) => i.id === String(active.id))
    const newIndex = items.findIndex((i) => i.id === String(over.id))
    if (oldIndex < 0 || newIndex < 0) return
    emit(arrayMove(items, oldIndex, newIndex))
  }

  const moveIndex = (from: number, to: number) => {
    if (to < 0 || to >= items.length) return
    emit(arrayMove(items, from, to))
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <div className='flex flex-col gap-2' data-testid='sortable-list'>
          {items.map((item, idx) => (
            <SortableRow
              key={item.id}
              id={item.id}
              index={idx}
              last={idx === items.length - 1}
              onMove={moveIndex}
            >
              {renderItem(item, idx)}
            </SortableRow>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  )
}

function SortableRow({
  id,
  index,
  last,
  onMove,
  children,
}: {
  id: string
  index: number
  last: boolean
  onMove: (from: number, to: number) => void
  children: React.ReactNode
}) {
  const t = useT()
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id })
  return (
    <div
      ref={setNodeRef}
      data-testid={`sortable-item-${id}`}
      style={{
        transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
        transition,
      }}
      className={cn('relative flex items-center gap-2 rounded-md border bg-card p-3', isDragging && 'z-10 shadow-md')}
    >
      <button
        type='button'
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={t('reorder.dragItem', { n: index + 1 })}
        data-testid={`drag-handle-${id}`}
        className='shrink-0 cursor-grab touch-none rounded p-1 text-muted-foreground hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none active:cursor-grabbing'
      >
        <GripVertical className='size-4' />
      </button>
      <div className='min-w-0 flex-1'>{children}</div>
      <div className='flex items-center gap-1'>
        <Button
          type='button'
          variant='ghost'
          size='icon'
          disabled={index === 0}
          aria-label={t('reorder.moveUp', { n: index + 1 })}
          data-testid={`move-up-${id}`}
          onClick={() => onMove(index, index - 1)}
        >
          <ArrowUp className='size-4' />
        </Button>
        <Button
          type='button'
          variant='ghost'
          size='icon'
          disabled={last}
          aria-label={t('reorder.moveDown', { n: index + 1 })}
          data-testid={`move-down-${id}`}
          onClick={() => onMove(index, index + 1)}
        >
          <ArrowDown className='size-4' />
        </Button>
      </div>
    </div>
  )
}
