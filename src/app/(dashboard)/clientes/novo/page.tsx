import { usuarioAtual } from '@/lib/supabase/usuario'
import { redirect } from 'next/navigation'
import { FormCliente } from '@/components/dashboard/form-cliente'

export default async function NovoClientePage() {
  const user = await usuarioAtual()
  if (!user) redirect('/login')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Novo cliente</h1>
        <p className="text-sm text-muted-foreground mt-1">Preencha os dados do cliente devedor.</p>
      </div>

      <FormCliente />
    </div>
  )
}
