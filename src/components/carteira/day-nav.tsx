'use client'
import { useEffect, useOptimistic, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight, CalendarDays, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

function shift(dia: string, delta: number): string {
  const d = new Date(dia + 'T12:00:00')
  d.setDate(d.getDate() + delta)
  return d.toISOString().split('T')[0]
}

export function DayNav({ dia }: { dia: string }) {
  const router = useRouter()
  const [carregando, startTransition] = useTransition()
  // Mostra a data nova na hora do toque, enquanto a pauta carrega do servidor
  const [diaVisivel, setDiaVisivel] = useOptimistic(dia)

  // Deixa ontem e amanhã prontos, para as setas responderem na hora.
  // Dar baixa em uma parcela descarta esse cache (revalidatePath nas actions).
  useEffect(() => {
    for (const delta of [-1, 1]) {
      router.prefetch(`/carteira?dia=${shift(dia, delta)}`, { kind: 'full' })
    }
  }, [dia, router])

  const d = new Date(diaVisivel + 'T12:00:00')
  const dataBR = d.toLocaleDateString('pt-BR')
  const semana = d.toLocaleDateString('pt-BR', { weekday: 'long' })

  function irPara(novo: string) {
    if (!novo || novo === diaVisivel) return
    startTransition(() => {
      setDiaVisivel(novo)
      router.push(`/carteira?dia=${novo}`)
    })
  }

  return (
    <div className="flex items-center gap-3">
      <Button variant="outline" size="icon" aria-label="Dia anterior" onClick={() => irPara(shift(diaVisivel, -1))}>
        <ChevronLeft className="h-4 w-4" />
      </Button>

      <div className="min-w-0">
        <p className="eyebrow flex items-center gap-1.5">
          Pauta do dia
          {carregando && <Loader2 className="h-3 w-3 animate-spin" aria-label="Carregando" />}
        </p>
        <p className="text-2xl font-serif-display leading-none">{dataBR}</p>
        <p className="text-xs text-muted-foreground first-letter:uppercase">{semana}</p>
      </div>

      <Button variant="outline" size="icon" aria-label="Próximo dia" onClick={() => irPara(shift(diaVisivel, 1))}>
        <ChevronRight className="h-4 w-4" />
      </Button>

      {/*
        O input de data fica transparente POR CIMA do botão: no iPhone o Safari só
        abre o calendário quando o próprio input é tocado (um input escondido com
        sr-only/showPicker() não abre). No computador, showPicker() abre o seletor
        ao clicar em qualquer parte do botão.
      */}
      <label className="relative ml-auto inline-flex items-center gap-1.5 rounded-lg border px-3 h-8 text-sm cursor-pointer hover:bg-muted transition-colors">
        <CalendarDays className="h-4 w-4" />
        Trocar dia
        <input
          type="date"
          value={diaVisivel}
          aria-label="Escolher dia da pauta"
          onChange={e => irPara(e.target.value)}
          onClick={e => {
            if (!window.matchMedia('(pointer: fine)').matches) return
            try { e.currentTarget.showPicker() } catch { /* abre pelo comportamento nativo */ }
          }}
          // text-base (16px) evita o zoom automático do Safari ao tocar
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 text-base appearance-none"
        />
      </label>
    </div>
  )
}
