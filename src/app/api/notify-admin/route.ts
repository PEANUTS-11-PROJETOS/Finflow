import { NextRequest, NextResponse } from 'next/server'
import nodemailer from 'nodemailer'
import { createAdminClient } from '@/lib/supabase/admin'

// Só avisa sobre cadastros feitos há pouco tempo e ainda não aprovados.
// A rota é pública (quem acabou de se cadastrar pode não ter sessão, se o
// Supabase exigir confirmação de e-mail), então nome/e-mail vêm do banco,
// nunca do corpo da requisição.
const JANELA_MS = 10 * 60 * 1000

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export async function POST(req: NextRequest) {
  let email: unknown
  try {
    ;({ email } = await req.json())
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  if (typeof email !== 'string' || !email.includes('@') || email.length > 320) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }

  const { data: credor, error: dbErr } = await createAdminClient()
    .from('credores')
    .select('nome, email, ativo, created_at')
    .eq('email', email.trim().toLowerCase())
    .maybeSingle()

  if (dbErr) {
    console.error('[notify-admin] erro ao buscar credor:', dbErr.message)
    return NextResponse.json({ ok: false }, { status: 500 })
  }

  const recente =
    credor?.created_at && Date.now() - new Date(credor.created_at).getTime() < JANELA_MS
  if (!credor || credor.ativo !== false || !recente) {
    // Resposta neutra: não revela se o e-mail existe.
    return NextResponse.json({ ok: true })
  }

  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    console.error('[notify-admin] GMAIL_USER ou GMAIL_APP_PASSWORD não configurados')
    return NextResponse.json({ ok: false }, { status: 500 })
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD,
    },
  })

  try {
    await transporter.sendMail({
      from: `"FinFlow by Peanuts Labs" <${process.env.GMAIL_USER}>`,
      to: process.env.GMAIL_USER,
      subject: '🔔 Novo usuário aguardando aprovação — FinFlow',
      html: `
        <div style="font-family:sans-serif;max-width:480px">
          <h2 style="color:#111">Novo cadastro no FinFlow</h2>
          <p style="font-size:11px;color:#999">FinFlow · by Peanuts Labs</p>
          <p>Um novo usuário se cadastrou e está aguardando sua aprovação:</p>
          <table style="border-collapse:collapse;width:100%">
            <tr><td style="padding:8px;color:#666">Nome</td><td style="padding:8px;font-weight:600">${escaparHtml(credor.nome)}</td></tr>
            <tr><td style="padding:8px;color:#666">Email</td><td style="padding:8px">${escaparHtml(credor.email)}</td></tr>
          </table>
          <a href="${process.env.NEXT_PUBLIC_URL}/admin" style="display:inline-block;margin-top:16px;padding:10px 20px;background:#111;color:#fff;border-radius:6px;text-decoration:none">
            Acessar painel admin
          </a>
        </div>
      `,
    })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[notify-admin] falha ao enviar e-mail:', err)
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
