// O servidor roda em UTC: das 21h à meia-noite no Brasil, toISOString() já
// devolve o dia seguinte. "Hoje" deve sempre sair daqui.
export const FUSO = 'America/Sao_Paulo'

/** Data de hoje no Brasil, em AAAA-MM-DD. */
export function hojeBR(agora: Date = new Date()): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(agora)
      .map(({ type, value }) => [type, value]),
  )
  return `${p.year}-${p.month}-${p.day}`
}

/** Soma dias a uma data AAAA-MM-DD. */
export function somarDias(dia: string, dias: number): string {
  const d = new Date(dia + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + dias)
  return d.toISOString().split('T')[0]
}

/** Dias corridos entre duas datas AAAA-MM-DD. */
export function diasEntre(de: string, ate: string): number {
  return Math.round((Date.parse(ate + 'T00:00:00Z') - Date.parse(de + 'T00:00:00Z')) / 86400000)
}
