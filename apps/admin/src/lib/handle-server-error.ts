import { tr, trAny } from '@/i18n/tr'
import { AxiosError } from 'axios'
import { toast } from 'sonner'

export function handleServerError(error: unknown) {
    console.error(error)
    let errMsg = tr('Something went wrong!')
    if (error instanceof AxiosError) {
        errMsg = error.response?.data?.message ?? error.response?.data?.title ?? errMsg
    }
    toast.error(trAny(errMsg))
}
