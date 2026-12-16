'use server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { diasDoCiclo, type Ciclo } from '@/lib/planos'

const ADMIN_EMAIL = 'soaresvinicius11112@gmail.com'

async function checkAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || user.email !== ADMIN_EMAIL) throw new Error('Não autorizado')
}

function novaDataVencimento(vencimentoAtual: string | null, ciclo: Ciclo): string {
  const baseMs = vencimentoAtual
    ? Math.max(Date.now(), new Date(vencimentoAtual + 'T12:00:00').getTime())
    : Date.now()
  const nova = new Date(baseMs)
  nova.setDate(nova.getDate() + diasDoCiclo(ciclo))
  return nova.toISOString().split('T')[0]
}

export async function confirmarPagamento(credorId: string, ciclo: Ciclo) {
  await checkAdmin()
  const admin = createAdminClient()

  const { data: credor } = await admin
    .from('credores')
    .select('data_vencimento, plano')
    .eq('id', credorId)
    .single()

  const baseVenc = credor?.plano === 'ativo' ? credor.data_vencimento : null

  await admin
    .from('credores')
    .update({
      plano: 'ativo',
      ciclo_plano: ciclo,
      pagamento_confirmado: true,
      ativo: true,
      data_vencimento: novaDataVencimento(baseVenc, ciclo),
    })
    .eq('id', credorId)

  revalidatePath('/admin')
}

export async function estenderTrial(credorId: string) {
  await checkAdmin()
  const admin = createAdminClient()
  const dataVenc = new Date()
  dataVenc.setDate(dataVenc.getDate() + 15)
  await admin
    .from('credores')
    .update({
      plano: 'ativo',
      ciclo_plano: null,
      ativo: true,
      data_vencimento: dataVenc.toISOString().split('T')[0],
    })
    .eq('id', credorId)
  revalidatePath('/admin')
}

export async function reverterParaTrial(credorId: string) {
  await checkAdmin()
  const admin = createAdminClient()
  await admin
    .from('credores')
    .update({
      plano: 'trial',
      ciclo_plano: null,
      pagamento_confirmado: false,
      data_vencimento: null,
    })
    .eq('id', credorId)
  revalidatePath('/admin')
}

/** Libera um cadastro pendente. O teste de 30 dias começa a contar daqui. */
export async function aprovarCredor(credorId: string): Promise<{ success?: boolean; error?: string }> {
  await checkAdmin()
  const { data, error } = await createAdminClient()
    .from('credores')
    .update({ ativo: true, aprovado_em: new Date().toISOString() })
    .eq('id', credorId)
    .is('aprovado_em', null)
    .select('id')

  if (error) {
    console.error('[admin] falha ao aprovar credor:', error.message)
    return { error: 'Não foi possível aprovar. Tente novamente.' }
  }
  revalidatePath('/admin')
  if (!data.length) return { error: 'Este cadastro já foi aprovado ou não existe mais.' }
  return { success: true }
}

export async function toggleCredorAtivo(credorId: string, ativo: boolean) {
  await checkAdmin()
  const admin = createAdminClient()
  await admin.from('credores').update({ ativo }).eq('id', credorId)
  revalidatePath('/admin')
}
