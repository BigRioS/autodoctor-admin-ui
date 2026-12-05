import { LogOut, Wrench } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router'
import { api } from '@/api/client'
import { Button } from '@/components/ui/button'
import { clearSession, useSession } from '@/lib/session'

const navClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? 'text-sm font-medium text-foreground' : 'text-sm text-muted-foreground hover:text-foreground'

export function AppLayout() {
  const session = useSession()

  async function logout() {
    if (session) await api.POST('/api/v1/auth/revoke', { body: { refreshToken: session.refreshToken } })
    clearSession()
  }

  return (
    <div className="min-h-svh bg-muted/40">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
          <nav className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2 font-semibold">
              <Wrench className="size-5" />
              AutoDoctor
            </Link>
            <NavLink to="/" end className={navClass}>
              Müraciətlər
            </NavLink>
            <NavLink to="/experts" className={navClass}>
              Ekspertlər
            </NavLink>
          </nav>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-muted-foreground">{session?.fullName}</span>
            <Button variant="ghost" size="sm" onClick={logout}>
              <LogOut />
              Çıxış
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
