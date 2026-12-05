import createClient, { type Middleware } from 'openapi-fetch'
import { clearSession, getAccessToken } from '@/lib/session'
import type { paths } from './schema'

export const API_URL = import.meta.env.VITE_API_URL ?? ''

export const api = createClient<paths>({ baseUrl: API_URL })

const auth: Middleware = {
  async onRequest({ request, schemaPath }) {
    if (schemaPath.startsWith('/api/v1/auth/')) return request
    const token = await getAccessToken()
    if (token) request.headers.set('Authorization', `Bearer ${token}`)
    return request
  },
  onResponse({ response, schemaPath }) {
    if (response.status === 401 && !schemaPath.startsWith('/api/v1/auth/')) clearSession()
    return response
  },
}

api.use(auth)

type ProblemDetails = { title?: string; detail?: string; errors?: Record<string, string[]> }

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/** Unwraps an openapi-fetch result, turning RFC 7807 problem details into an ApiError with a readable message. */
export async function call<T>(request: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  const { data, error, response } = await request
  if (response.ok) return data as T

  const problem = (error ?? {}) as ProblemDetails
  const validation = problem.errors ? Object.values(problem.errors).flat()[0] : undefined
  throw new ApiError(validation ?? problem.detail ?? problem.title ?? 'Xəta baş verdi.', response.status)
}
