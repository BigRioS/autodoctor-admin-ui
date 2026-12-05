import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, call } from './client'
import type { ExpertResponse, InboxFilter } from './types'

const PAGE_SIZE = 20
const LIVE_REFRESH_MS = 30_000

export function useLookups() {
  return useQuery({
    queryKey: ['lookups'],
    queryFn: () => call(api.GET('/api/v1/lookups')),
    staleTime: 5 * 60_000,
  })
}

export function useInbox(filter: InboxFilter) {
  return useQuery({
    queryKey: ['inbox', filter],
    queryFn: () =>
      call(
        api.GET('/api/v1/applications', {
          params: {
            query: {
              StatusId: filter.statusId,
              CountryId: filter.countryId,
              AdminId: filter.adminId,
              RegisteredFrom: filter.registeredFrom,
              RegisteredTo: filter.registeredTo,
              Search: filter.search,
              Page: filter.page,
              PageSize: PAGE_SIZE,
            },
          },
        }),
      ),
    placeholderData: keepPreviousData,
    refetchInterval: LIVE_REFRESH_MS, // SLA countdowns and new applications
  })
}

export function useApplication(id: number) {
  return useQuery({
    queryKey: ['application', id],
    queryFn: () => call(api.GET('/api/v1/applications/{id}', { params: { path: { id } } })),
    refetchInterval: LIVE_REFRESH_MS,
  })
}

function useApplicationMutation<TVariables>(id: number, mutate: (variables: TVariables) => Promise<unknown>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: mutate,
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['application', id] }),
        queryClient.invalidateQueries({ queryKey: ['inbox'] }),
      ]),
  })
}

export function useTake(id: number) {
  return useApplicationMutation(id, () => call(api.POST('/api/v1/applications/{id}/take', { params: { path: { id } } })))
}

export function useApprove(id: number) {
  return useApplicationMutation(id, () => call(api.POST('/api/v1/applications/{id}/approve', { params: { path: { id } } })))
}

export function useReturn(id: number) {
  return useApplicationMutation(id, (body: { reason: string; message: string }) =>
    call(api.POST('/api/v1/applications/{id}/return', { params: { path: { id } }, body })),
  )
}

export function useReject(id: number) {
  return useApplicationMutation(id, (body: { reason: string; message: string; block: boolean }) =>
    call(api.POST('/api/v1/applications/{id}/reject', { params: { path: { id } }, body })),
  )
}

export function useTranslate(id: number) {
  return useMutation({
    mutationFn: (text: string) =>
      call(api.POST('/api/v1/applications/{id}/translate', { params: { path: { id } }, body: { text } })),
  })
}

export function useUpdateExpertTemplate(id: number) {
  return useApplicationMutation(id, (body: { templateEn: string; templateZh: string }) =>
    call(api.PUT('/api/v1/applications/{id}/expert-request/template', { params: { path: { id } }, body })),
  )
}

export function useSendToExpert(id: number) {
  return useApplicationMutation(id, (expertId: number) =>
    call(api.POST('/api/v1/applications/{id}/expert-request/sendings', { params: { path: { id } }, body: { expertId } })),
  )
}

export function useSaveExpertResponse(id: number) {
  return useApplicationMutation(id, (body: ExpertResponse) =>
    call(api.PUT('/api/v1/applications/{id}/expert-request/response', { params: { path: { id } }, body })),
  )
}

export function useTranslateExpertResponse(id: number) {
  return useMutation({
    mutationFn: (text: string) =>
      call(api.POST('/api/v1/applications/{id}/expert-request/response/translate', { params: { path: { id } }, body: { text } })),
  })
}

export function useRejectNotSolvable(id: number) {
  return useApplicationMutation(id, (body: { reason: string; message: string }) =>
    call(api.POST('/api/v1/applications/{id}/reject-not-solvable', { params: { path: { id } }, body })),
  )
}

export function useUsdRate(enabled: boolean) {
  return useQuery({
    queryKey: ['usd-rate'],
    queryFn: () => call(api.GET('/api/v1/exchange-rates/usd')),
    enabled,
    staleTime: 10 * 60_000,
  })
}

export function useSendPriceOffer(id: number) {
  return useApplicationMutation(id, (body: { price: number; travelFee: number | null }) =>
    call(api.POST('/api/v1/applications/{id}/price-offer', { params: { path: { id } }, body })),
  )
}

export function useAcceptCounterOffer(id: number) {
  return useApplicationMutation(id, () =>
    call(api.POST('/api/v1/applications/{id}/price-offer/accept-counter-offer', { params: { path: { id } } })),
  )
}

export function useSendFinalPrice(id: number) {
  return useApplicationMutation(id, (price: number) =>
    call(api.POST('/api/v1/applications/{id}/price-offer/final-price', { params: { path: { id } }, body: { price } })),
  )
}

export function useScheduleVisit(id: number) {
  return useApplicationMutation(id, (appointmentDate: string) =>
    call(api.POST('/api/v1/applications/{id}/visit', { params: { path: { id } }, body: { appointmentDate } })),
  )
}

export function useResolve(id: number) {
  return useApplicationMutation(id, (body: { paidAmount: number | null; currencyId: number | null }) =>
    call(api.POST('/api/v1/applications/{id}/resolve', { params: { path: { id } }, body })),
  )
}

export function useNotResolved(id: number) {
  return useApplicationMutation(id, (body: { reason: string; message: string }) =>
    call(api.POST('/api/v1/applications/{id}/not-resolved', { params: { path: { id } }, body })),
  )
}

export function useExperts(activeOnly: boolean) {
  return useQuery({
    queryKey: ['experts', activeOnly],
    queryFn: () => call(api.GET('/api/v1/experts', { params: { query: { activeOnly } } })),
  })
}

export function useSaveExpert() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...body }: { id?: number; name: string; wechatId: string; active: boolean }) => {
      if (id) await call(api.PUT('/api/v1/experts/{id}', { params: { path: { id } }, body }))
      else await call(api.POST('/api/v1/experts', { body: { name: body.name, wechatId: body.wechatId } }))
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['experts'] }),
  })
}

export async function fetchFile(id: number) {
  return call(api.GET('/api/v1/files/{id}', { params: { path: { id } }, parseAs: 'blob' })) as Promise<Blob>
}

export function useSendPaymentLink(id: number) {
  return useApplicationMutation(id, (url: string) =>
    call(api.POST('/api/v1/applications/{id}/payment-links', { params: { path: { id } }, body: { url } })),
  )
}

export function useCancelPaymentLink(id: number) {
  return useApplicationMutation(id, (linkId: number) =>
    call(api.POST('/api/v1/applications/{id}/payment-links/{linkId}/cancel', { params: { path: { id, linkId } } })),
  )
}

export function useRecordPayment(id: number) {
  return useApplicationMutation(id, (body: { amount: number; currencyId: number; paymentDate: string; transactionId: string }) =>
    call(api.POST('/api/v1/applications/{id}/payment', { params: { path: { id } }, body })),
  )
}

export function useRecordRefund(id: number) {
  return useApplicationMutation(id, (body: {
    completed: boolean
    amount: number
    refundDate: string
    transactionId: string | null
    failReason: string | null
  }) => call(api.POST('/api/v1/applications/{id}/refunds', { params: { path: { id } }, body })))
}
