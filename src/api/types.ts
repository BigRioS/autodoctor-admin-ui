import type { components } from './schema'

type Schemas = components['schemas']

export type InboxItem = Schemas['InboxItemDto']
export type ApplicationDetails = Schemas['ApplicationDetailsDto']
export type ApplicationAction = Schemas['ApplicationAction']
export type SlaState = Schemas['SlaState']
export type Message = Schemas['MessageDto']
export type StatusHistory = Schemas['StatusHistoryDto']
export type Lookups = Schemas['GetLookupsQueryResponse']
export type ExpertRequest = Schemas['ExpertRequestDto']
export type ExpertSending = Schemas['ExpertSendingDto']
export type Expert = Schemas['ExpertDto']
export type ExpertResponse = Schemas['SaveExpertResponseRequest']
export type PriceOffer = Schemas['PriceOfferDto']
export type PaymentLink = Schemas['PaymentLinkDto']
export type Refund = Schemas['RefundDto']

export type InboxFilter = {
  statusId?: number
  countryId?: number
  adminId?: number
  registeredFrom?: string
  registeredTo?: string
  search?: string
  page: number
}
