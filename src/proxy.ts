import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Endpoints de API com autenticação própria (cron via Bearer CRON_SECRET)
  // não passam pelo controle de sessão — senão seriam redirecionados p/ login.
  // notify-admin é chamado logo após o cadastro, quando o usuário pode ainda
  // não ter sessão (confirmação de e-mail); a rota valida tudo pelo banco.
  // auth/callback recebe o link de confirmação/redefinição de senha sem sessão.
  if (
    pathname.startsWith('/api/cron') ||
    pathname === '/api/notify-admin' ||
    pathname === '/api/auth/callback'
  ) {
    return NextResponse.next({ request })
  }

  const response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cs) =>
          cs.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          ),
      },
    }
  )

  // Confere o token localmente e renova a sessão se estiver vencida, sem uma
  // ida ao servidor de autenticação a cada navegação.
  const { data: sessao } = await supabase.auth.getClaims()
  const user = sessao?.claims

  const rotasPublicas = ['/', '/pricing', '/login', '/signup', '/recuperar-senha', '/termos', '/privacidade']
  const isPublica = rotasPublicas.includes(pathname)

  if (!user && !isPublica) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  if (user && ['/login', '/signup'].includes(pathname)) {
    return NextResponse.redirect(new URL('/carteira', request.url))
  }

  return response
}

// manifest e sw.js precisam ficar públicos: o navegador busca o manifest sem
// cookies e, se cair no login, o app deixa de ser instalável.
export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
