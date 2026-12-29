// Reglas del juego: comparar comandos, guardar el avance, repaso espaciado y sonidos.

import { COMANDOS, NIVELES, type Comando, type IdEquipo } from './datos/comandos'

// ── Comparación de comandos ──────────────────────────────

const ABREVIABLES: IdEquipo[] = ['r1', 'sw1', 'olt', 'zte']

export function normalizar(texto: string): string {
  return texto
    .trim()
    .toLowerCase()
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/^sudo\s+/, '')
    .replace(/\s*\|\s*/g, ' | ')
    .replace(/\s+/g, ' ')
}

const puerto = (t: string) => t.replace(/\b(?:gigabitethernet|gig|gi|g)\s?(\d+(?:\/\d+)+)/g, 'gi$1')

export function coincide(entrada: string, comando: string, equipo: IdEquipo): boolean {
  let a = normalizar(entrada)
  let b = normalizar(comando)
  if (a === b) return true
  if (!ABREVIABLES.includes(equipo)) return false
  // Cisco y Huawei aceptan abreviaturas: "sh ip int br"
  a = puerto(a)
  b = puerto(b)
  const ta = a.split(' ')
  const tb = b.split(' ')
  return ta.length === tb.length && tb.every((t, i) => t === ta[i] || ((ta[i].length >= 2 || (i > 0 && ta[i].length === 1)) && !/\d/.test(t) && t.startsWith(ta[i])))
}

// Dice cuál es la primera parte equivocada, sin regalar la respuesta completa.
export function pistaDeError(entrada: string, comando: string): string {
  const a = normalizar(entrada).split(' ')
  const b = normalizar(comando).split(' ')
  const i = b.findIndex((t, k) => t !== a[k])
  if (i === -1) return 'Escribiste de más al final.'
  if (a[i] === undefined) return i === 0 ? 'Escribe el comando.' : `Vas bien, pero falta algo después de "${a.slice(-1)[0]}".`
  return i === 0 ? `No empieza con "${a[0]}".` : `Hasta "${b[i - 1]}" está bien. Revisa "${a[i]}".`
}

// Órdenes que cortan el servicio o destruyen datos.
export function esPeligroso(entrada: string): boolean {
  return /^(reload|reboot|poweroff|init 0|shutdown|clear ip bgp|no |undo |ont (delete|reset|deactivate)|rm |del |format |mkfs|kill|iptables -f|switchport trunk allowed vlan \d)/.test(normalizar(entrada))
}

// ── Avance ───────────────────────────────────────────────

export type Ficha = { caja: number; vence: number }
export type Avance = {
  xp: number
  racha: number
  ultimoDia: number
  fichas: Record<string, Ficha>
  casos: Record<string, number>
  examenes: number[]
  record: number
  sonido: boolean
}

export const AVANCE_INICIAL: Avance = { xp: 0, racha: 0, ultimoDia: 0, fichas: {}, casos: {}, examenes: [], record: 0, sonido: true }
const CLAVE = 'turno-noche-v1'
const ESPERA = [0, 1, 2, 4, 9, 20] // días hasta el siguiente repaso, según la caja

// Día local, no UTC, para que la racha cambie a la medianoche del jugador.
export function hoy(): number {
  const d = new Date()
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)
}

export function cargar(): Avance {
  try {
    return { ...AVANCE_INICIAL, ...JSON.parse(localStorage.getItem(CLAVE) || '{}') }
  } catch {
    return AVANCE_INICIAL
  }
}

export function guardar(a: Avance) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(a))
  } catch {}
}

export function sumar(a: Avance, xp: number): Avance {
  const d = hoy()
  const racha = a.ultimoDia === d ? a.racha : a.ultimoDia === d - 1 ? a.racha + 1 : 1
  return { ...a, xp: a.xp + xp, racha, ultimoDia: d }
}

export function calificar(a: Avance, id: string, bien: boolean): Avance {
  const antes = a.fichas[id]?.caja ?? 0
  const caja = bien ? Math.min(5, antes + 1) : 1
  return { ...a, fichas: { ...a.fichas, [id]: { caja, vence: hoy() + (bien ? ESPERA[caja] : 0) } } }
}

export const delNivel = (n: number) => COMANDOS.filter((x) => x.nivel === n)
export const pendientes = (a: Avance) => COMANDOS.filter((x) => a.fichas[x.id] && a.fichas[x.id].vence <= hoy())
export const nuevos = (a: Avance, n: number) => delNivel(n).filter((x) => !a.fichas[x.id])

export function dominio(a: Avance, n: number): number {
  const lista = delNivel(n)
  return lista.reduce((s, x) => s + Math.min(1, (a.fichas[x.id]?.caja ?? 0) / 3), 0) / lista.length
}

export function abierto(a: Avance, n: number): boolean {
  if (n === 1 || a.examenes.includes(n - 1)) return true
  const previo = delNivel(n - 1)
  return abierto(a, n - 1) && previo.filter((x) => a.fichas[x.id]).length / previo.length >= 0.6
}

export const nivelActual = (a: Avance) =>
  NIVELES.find((v) => abierto(a, v.n) && nuevos(a, v.n).length > 0)?.n ?? [...NIVELES].reverse().find((v) => abierto(a, v.n))!.n

const RANGOS: [number, string][] = [
  [0, 'Practicante'],
  [300, 'Analista NOC N1'],
  [900, 'Analista NOC N2'],
  [1800, 'Analista SOC N1'],
  [3200, 'Analista SOC N2'],
  [5000, 'Ingeniero N3'],
]

export function rango(xp: number) {
  const i = RANGOS.findLastIndex(([m]) => xp >= m)
  const sig = RANGOS[i + 1]
  return { nombre: RANGOS[i][1], siguiente: sig?.[1], falta: sig ? sig[0] - xp : 0, parte: sig ? (xp - RANGOS[i][0]) / (sig[0] - RANGOS[i][0]) : 1 }
}

export function barajar<T>(lista: T[]): T[] {
  const l = [...lista]
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[l[i], l[j]] = [l[j], l[i]]
  }
  return l
}

export const opcionesDe = (x: Comando) => barajar([x.correcta, ...x.malas])

// ── Sonido ───────────────────────────────────────────────

let audio: AudioContext | null = null
let activo = true
export const activarSonido = (v: boolean) => void (activo = v)

const NOTAS = {
  bien: [[660, 0, 0.09], [990, 0.08, 0.14]],
  mal: [[180, 0, 0.18]],
  alerta: [[740, 0, 0.08], [740, 0.14, 0.08]],
  caida: [[300, 0, 0.12], [200, 0.1, 0.16], [110, 0.22, 0.3]],
  victoria: [[523, 0, 0.12], [659, 0.1, 0.12], [784, 0.2, 0.12], [1047, 0.3, 0.3]],
  toque: [[520, 0, 0.03]],
}

export function sonar(cual: keyof typeof NOTAS) {
  if (!activo) return
  try {
    audio ??= new AudioContext()
    void audio.resume()
    for (const [f, en, dura] of NOTAS[cual]) {
      const o = audio.createOscillator()
      const g = audio.createGain()
      const t = audio.currentTime + en
      o.type = cual === 'mal' || cual === 'caida' ? 'triangle' : 'sine'
      o.frequency.value = f
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.07, t + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, t + dura)
      o.connect(g).connect(audio.destination)
      o.start(t)
      o.stop(t + dura + 0.02)
    }
  } catch {}
}
