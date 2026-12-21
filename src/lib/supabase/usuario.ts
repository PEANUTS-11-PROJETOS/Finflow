import { cache } from 'react'
import { createClient } from './server'

// Para LEITURA nas páginas. getClaims() confere a assinatura do token aqui
// mesmo (chave ES256 do projeto, guardada em memória), sem ir ao servidor de
// autenticação como getUser() faz. Quem protege os dados continua sendo o RLS.
// Server Actions e rotas de API seguem com getUser().
//
// cache(): layout, header e página dividem o mesmo resultado na requisição.
export const usuarioAtual = cache(async () => {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (!data) return null
  return { id: data.claims.sub, email: data.claims.email }
})

export const credorAtual = cache(async () => {
  const user = await usuarioAtual()
  if (!user) return null
  const supabase = await createClient()
  const { data } = await supabase
    .from('credores')
    .select('nome, ativo, aprovado_em, plano, created_at, data_vencimento')
    .eq('id', user.id)
    .single()
  return data
})
