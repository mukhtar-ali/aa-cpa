import { tr } from '@/i18n/tr'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  DoubleArrowLeftIcon,
  DoubleArrowRightIcon,
} from '@radix-ui/react-icons'
import { cn, getPageNumbers } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
} from '@/components/ui/select'

type ServerSidePaginationProps = {
  currentPage: number
  totalPages: number
  total: number
  limit: number
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
  className?: string
}

export function ServerSidePagination({
  currentPage,
  totalPages,
  total,
  limit,
  onPageChange,
  onPageSizeChange,
  className,
}: ServerSidePaginationProps) {
  const pageNumbers = getPageNumbers(currentPage, totalPages)
  const startRecord = (currentPage - 1) * limit + 1
  const endRecord = Math.min(currentPage * limit, total)

  return (
    <div
      className={cn(
        'flex items-center justify-between overflow-clip px-2',
        '@max-2xl/content:flex-col-reverse @max-2xl/content:gap-4',
        className
      )}
      style={{ overflowClipMargin: 1 }}
    >
      <div className='flex w-full items-center justify-between'>
        <div className='flex w-[100px] items-center justify-center text-sm font-medium @2xl/content:hidden'>
          {tr('Page {currentPage} of {totalPages}', { currentPage, totalPages })}
        </div>
        <div className='flex items-center gap-2 @max-2xl/content:flex-row-reverse'>
          <Select
            value={`${limit}`}
            onValueChange={(value) => {
              onPageSizeChange(Number(value))
            }}
          >
            <SelectTrigger className='h-8 w-[70px]' aria-label={tr('Rows per page')}>
              <SelectValue placeholder={limit} />
            </SelectTrigger>
            <SelectContent side='top'>
              <SelectGroup>
                {[10, 20, 30, 40, 50].map((pageSize) => (
                  <SelectItem key={pageSize} value={`${pageSize}`}>
                    {pageSize}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <p className='hidden text-sm font-medium sm:block'>{tr('Rows per page')}</p>
        </div>
      </div>

      <div className='flex items-center sm:gap-6 lg:gap-8'>
        <div className='flex w-[100px] items-center justify-center text-sm font-medium @max-3xl/content:hidden'>
          {tr('Page {currentPage} of {totalPages}', { currentPage, totalPages })}
        </div>
        <div className='flex items-center gap-2'>
          <Button
            variant='outline'
            className='size-8 p-0 @max-md/content:hidden'
            onClick={() => onPageChange(1)}
            disabled={currentPage === 1}
          >
            <span className='sr-only'>{tr('Go to first page')}</span>
            <DoubleArrowLeftIcon className='size-4 rtl:rotate-180' />
          </Button>
          <Button
            variant='outline'
            className='size-8 p-0'
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
          >
            <span className='sr-only'>{tr('Go to previous page')}</span>
            <ChevronLeftIcon className='size-4 rtl:rotate-180' />
          </Button>

          {/* Page number buttons */}
          {pageNumbers.map((pageNumber, index) => (
            <div key={`${pageNumber}-${index}`} className='flex items-center'>
              {pageNumber === '...' ? (
                <span className='px-1 text-sm text-muted-foreground'>...</span>
              ) : (
                <Button
                  variant={currentPage === pageNumber ? 'default' : 'outline'}
                  className='h-8 min-w-8 px-2'
                  onClick={() => onPageChange(pageNumber as number)}
                >
                  <span className='sr-only'>{tr('Go to page {pageNumber}', { pageNumber })}</span>
                  {pageNumber}
                </Button>
              )}
            </div>
          ))}

          <Button
            variant='outline'
            className='size-8 p-0'
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
          >
            <span className='sr-only'>{tr('Go to next page')}</span>
            <ChevronRightIcon className='size-4 rtl:rotate-180' />
          </Button>
          <Button
            variant='outline'
            className='size-8 p-0 @max-md/content:hidden'
            onClick={() => onPageChange(totalPages)}
            disabled={currentPage === totalPages}
          >
            <span className='sr-only'>{tr('Go to last page')}</span>
            <DoubleArrowRightIcon className='size-4 rtl:rotate-180' />
          </Button>
        </div>
      </div>

      {/* Total records indicator */}
      <div className='hidden text-sm text-muted-foreground lg:block'>
        {total > 0 ? (
          <>
            {tr('Showing {startRecord} to {endRecord} of {total} results', { startRecord, endRecord, total })}
          </>
        ) : (
          tr('No results')
        )}
      </div>
    </div>
  )
}
