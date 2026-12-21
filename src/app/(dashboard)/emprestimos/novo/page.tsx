import { createClient } from '@/lib/supabase/server'
import { usuarioAtual } from '@/lib/supabase/usuario'
import { redirect } from 'next/navigation'
import { FormEmprestimo } from '@/components/dashboard/form-emprestimo'

export default async function NovoEmprestimoPage() {
  const supabase = await createClient()
  const user = await usuarioAtual()
  if (!user) redirect('/login')

  const { data: clientes } = await supabase
    .from('clientes')
    .select('id, nome')
    .eq('ativo', true)
    .order('nome')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Novo empréstimo</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Escolha o tipo e preencha os dados do empréstimo.
        </p>
      </div>
      <FormEmprestimo clientes={clientes ?? []} />
    </div>
  )
}
