import { credorAtual, usuarioAtual } from '@/lib/supabase/usuario'
import { redirect } from 'next/navigation'
import { Header } from '@/components/dashboard/header'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { Toaster } from '@/components/ui/sonner'
import { estadoConta } from '@/lib/planos'

const ADMIN_EMAIL = 'soaresvinicius11112@gmail.com'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await usuarioAtual()
  if (!user) redirect('/login')
  if (user.email === ADMIN_EMAIL) redirect('/admin')

  const credor = await credorAtual()

  if (credor?.ativo === false) {
    redirect(credor.aprovado_em ? '/conta-desativada' : '/aguardando-aprovacao')
  }
  if (credor && estadoConta(credor.plano, credor.aprovado_em ?? credor.created_at, credor.data_vencimento) === 'expirado') {
    redirect('/upgrade')
  }

  return (
    <>
      <DashboardShell header={<Header />}>
        {children}
      </DashboardShell>
      <Toaster richColors position="top-right" />
    </>
  )
}
