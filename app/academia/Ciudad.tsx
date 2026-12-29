'use client'

// La ciudad: cada barrio depende de la red. Sus ventanas se encienden, se apagan o se ponen rojas
// según el estado del nodo. Se dibuja en canvas; las etiquetas son botones HTML accesibles.

import { useEffect, useRef, useState } from 'react'
import s from './academia.module.css'

export type Nodo = 'proveedor' | 'central' | 'norte' | 'sur' | 'oficinas' | 'servidores' | 'hospital'
export type Estado = 'ok' | 'lento' | 'caido' | 'ataque' | 'aislado'
export type Etiqueta = { titulo: string; detalle?: string; tono?: 'normal' | 'alerta' | 'grave' | 'apagado'; barra?: number }

const TW = 34
const TH = 17
// Posición de cada nodo, en casillas de la cuadrícula isométrica.
const NODOS: Record<Nodo, { x: number; y: number; alto: number }> = {
  proveedor: { x: -9, y: -9, alto: 120 },
  central: { x: 0, y: 0, alto: 92 },
  norte: { x: -11, y: 2, alto: 30 },
  sur: { x: -3, y: 11, alto: 30 },
  oficinas: { x: 11, y: 9.5, alto: 80 },
  servidores: { x: 11, y: -3, alto: 54 },
  hospital: { x: 2, y: -11, alto: 62 },
}
export const TODOS = Object.keys(NODOS) as Nodo[]
export const NOMBRE_NODO: Record<Nodo, string> = {
  proveedor: 'Proveedor', central: 'Central', norte: 'Barrio Norte', sur: 'Barrio Sur', oficinas: 'Oficinas', servidores: 'Servidores', hospital: 'Hospital',
}

type P = [number, number]
const RUTAS: { a: Nodo; b: Nodo; puntos: P[] }[] = TODOS.filter((n) => n !== 'central').map((b) => ({
  a: 'central',
  b,
  puntos: [[0, 0], [NODOS[b].x, 0], [NODOS[b].x, NODOS[b].y]],
}))

const ANCHO = 900
const ALTO = 640
const CX = ANCHO / 2 - 10
const CY = ALTO / 2 + 18
const iso = (x: number, y: number, z = 0): P => [CX + ((x - y) * TW) / 2, CY + ((x + y) * TH) / 2 - z]

function azar(semilla: number) {
  let t = semilla
  return () => {
    t = (t + 0x6d2b79f5) | 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

type Ventana = { cara: 0 | 1; u: number; v: number; umbral: number; tinte: number }
type Edificio = { x: number; y: number; w: number; h: number; nodo: Nodo; hito: boolean; ventanas: Ventana[] }

const EDIFICIOS: Edificio[] = (() => {
  const rnd = azar(7)
  const lista: Edificio[] = []
  const cercaDeVia = (x: number, y: number) =>
    RUTAS.some(({ puntos: [, q, r] }) =>
      (Math.abs(y) < 1.15 && x > Math.min(0, q[0]) - 1 && x < Math.max(0, q[0]) + 1) ||
      (Math.abs(x - q[0]) < 1.15 && y > Math.min(0, r[1]) - 1 && y < Math.max(0, r[1]) + 1))
  const agregar = (x: number, y: number, w: number, h: number, nodo: Nodo, hito: boolean) => {
    const ventanas: Ventana[] = []
    const filas = Math.max(1, Math.floor(h / 9))
    const cols = hito ? 4 : 3
    for (const cara of [0, 1] as const)
      for (let f = 0; f < filas; f++)
        for (let k = 0; k < cols; k++)
          if (rnd() > 0.18) ventanas.push({ cara, u: (k + 0.5) / cols, v: (f + 0.55) / filas, umbral: rnd() * 0.96, tinte: rnd() })
    lista.push({ x, y, w, h, nodo, hito, ventanas })
  }
  for (const n of TODOS) {
    const c = NODOS[n]
    const f = n === 'central' ? 0 : 1.75
    // El hito va al lado de la vía, no encima.
    agregar(c.x - f, c.y - f, 2.3, c.alto, n, true)
  }
  for (let x = -15; x <= 15; x += 1.75)
    for (let y = -15; y <= 15; y += 1.75) {
      let nodo: Nodo = 'central'
      let d = 99
      for (const n of TODOS) {
        const e = Math.hypot(x - NODOS[n].x, y - NODOS[n].y)
        if (e < d) [d, nodo] = [e, n]
      }
      if (d > 5.4 || rnd() < d / 11 || cercaDeVia(x, y)) continue
      const c = NODOS[nodo]
      const f = nodo === 'central' ? 0 : 1.75
      if (Math.abs(x - (c.x - f)) < 2.1 && Math.abs(y - (c.y - f)) < 2.1) continue
      agregar(x, y, 1.15 + rnd() * 0.25, (0.3 + rnd() * 0.45) * Math.min(c.alto, 70) + 6, nodo, false)
    }
  return lista.sort((a, b) => a.x + a.y - (b.x + b.y))
})()

const COLOR: Record<Estado, [string, string]> = {
  ok: ['#ffc56e', '#ffe3ae'],
  lento: ['#d98a3a', '#b8702c'],
  caido: ['#ffc56e', '#ffe3ae'],
  ataque: ['#ff5247', '#ff8a70'],
  aislado: ['#6f9dff', '#a5c1ff'],
}

const cara = (g: CanvasRenderingContext2D, puntos: P[], color: string) => {
  g.fillStyle = color
  g.beginPath()
  puntos.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
  g.fill()
}

function dibujarBase(g: CanvasRenderingContext2D, luz: Record<Nodo, number>, est: Record<Nodo, Estado>, t: number) {
  for (const { puntos } of RUTAS) {
    g.strokeStyle = '#1d2b3f'
    g.lineWidth = 9
    g.lineJoin = 'round'
    g.lineCap = 'round'
    g.beginPath()
    puntos.forEach((p, i) => {
      const [x, y] = iso(...p)
      if (i) g.lineTo(x, y)
      else g.moveTo(x, y)
    })
    g.stroke()
  }
  for (const e of EDIFICIOS) {
    const m = e.w / 2
    const [x0, y0, x1, y1] = [e.x - m, e.y - m, e.x + m, e.y + m]
    const claro = e.hito ? 1 : 0
    cara(g, [iso(x0, y1), iso(x1, y1), iso(x1, y1, e.h), iso(x0, y1, e.h)], claro ? '#24364f' : '#182539')
    cara(g, [iso(x1, y1), iso(x1, y0), iso(x1, y0, e.h), iso(x1, y1, e.h)], claro ? '#1a2a40' : '#111c2d')
    cara(g, [iso(x0, y0, e.h), iso(x1, y0, e.h), iso(x1, y1, e.h), iso(x0, y1, e.h)], claro ? '#3a5273' : '#22324a')
    const nivel = luz[e.nodo]
    const estado = est[e.nodo]
    const [c1, c2] = COLOR[estado]
    const titila = estado === 'lento' || estado === 'ataque'
    const an = 0.09 * e.w
    for (const v of e.ventanas) {
      let on = v.umbral < nivel
      if (on && titila) on = Math.sin(t / 260 + v.tinte * 40) > (estado === 'ataque' ? -0.75 : -0.2)
      g.fillStyle = on ? (v.tinte > 0.6 ? c2 : c1) : '#0c1523'
      const z = v.v * e.h
      const u = v.u * e.w
      const [ax, ay] = v.cara === 0 ? iso(x0 + u - an, y1, z) : iso(x1, y1 - u + an, z)
      const [bx, by] = v.cara === 0 ? iso(x0 + u + an, y1, z) : iso(x1, y1 - u - an, z)
      g.beginPath()
      g.moveTo(ax, ay)
      g.lineTo(bx, by)
      g.lineTo(bx, by - 4.4)
      g.lineTo(ax, ay - 4.4)
      g.fill()
    }
    if (e.hito) decorar(g, e)
  }
}

function decorar(g: CanvasRenderingContext2D, e: Edificio) {
  const [x, y] = iso(e.x, e.y, e.h)
  if (e.nodo === 'proveedor' || e.nodo === 'central') {
    g.strokeStyle = '#8fa6c4'
    g.lineWidth = 1.6
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x, y - 34)
    g.moveTo(x - 7, y - 20)
    g.lineTo(x + 7, y - 20)
    g.moveTo(x - 4, y - 27)
    g.lineTo(x + 4, y - 27)
    g.stroke()
    g.fillStyle = '#ff6a5c'
    g.beginPath()
    g.arc(x, y - 35, 2.4, 0, 7)
    g.fill()
  }
  if (e.nodo === 'hospital') {
    g.fillStyle = '#f3f6fb'
    g.fillRect(x - 2.5, y - 8, 5, 16)
    g.fillRect(x - 9, y - 2.5, 18, 5)
  }
}

function enRuta(puntos: P[], p: number): P {
  const tramos = puntos.slice(1).map((q, i) => Math.hypot(q[0] - puntos[i][0], q[1] - puntos[i][1]))
  let d = p * tramos.reduce((a, b) => a + b, 0)
  for (let i = 0; i < tramos.length; i++) {
    if (d <= tramos[i] && tramos[i] > 0) {
      const k = d / tramos[i]
      const [a, b] = [puntos[i], puntos[i + 1]]
      return iso(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)
    }
    d -= tramos[i]
  }
  return iso(...puntos[puntos.length - 1])
}

const FLUJO: Record<Estado, { color: string; vel: number; cuantos: number }> = {
  ok: { color: '#7fe3e0', vel: 1, cuantos: 4 },
  lento: { color: '#e0a04c', vel: 0.28, cuantos: 5 },
  caido: { color: '#7fe3e0', vel: 0, cuantos: 0 },
  ataque: { color: '#ff5247', vel: 1.9, cuantos: 8 },
  aislado: { color: '#6f9dff', vel: 0, cuantos: 0 },
}

export default function Ciudad({ estados = {}, luz = {}, etiquetas = {}, foco, onNodo }: {
  estados?: Partial<Record<Nodo, Estado>>
  luz?: Partial<Record<Nodo, number>>
  etiquetas?: Partial<Record<Nodo, Etiqueta>>
  foco?: Nodo | null
  onNodo?: (n: Nodo) => void
}) {
  const caja = useRef<HTMLDivElement>(null)
  const lienzo = useRef<HTMLCanvasElement>(null)
  const datos = useRef({ estados, luz })
  datos.current = { estados, luz }
  const [vista, setVista] = useState({ k: 1, dx: 0, dy: 0 })

  useEffect(() => {
    const cont = caja.current!
    const cv = lienzo.current!
    const g = cv.getContext('2d')!
    const base = document.createElement('canvas')
    const gb = base.getContext('2d')!
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
    const actual = Object.fromEntries(TODOS.map((n) => [n, 0])) as Record<Nodo, number>
    let v = { k: 1, dx: 0, dy: 0, d: 1 }
    let firma = ''
    let ultimo = 0
    let ultimaBase = 0
    let id = 0

    const medir = () => {
      const { width, height } = cont.getBoundingClientRect()
      if (!width || !height) return
      const d = Math.min(devicePixelRatio || 1, 2)
      const k = Math.min(width / 840, height / 590)
      v = { k, dx: (width - ANCHO * k) / 2, dy: (height - ALTO * k) / 2, d }
      for (const c of [cv, base]) {
        c.width = Math.round(width * d)
        c.height = Math.round(height * d)
      }
      firma = ''
      setVista({ k, dx: v.dx, dy: v.dy })
    }
    const ro = new ResizeObserver(medir)
    ro.observe(cont)
    medir()

    const cuadro = (t: number) => {
      id = requestAnimationFrame(cuadro)
      const dt = Math.min(60, t - ultimo)
      ultimo = t
      const est = Object.fromEntries(TODOS.map((n) => [n, datos.current.estados[n] ?? 'ok'])) as Record<Nodo, Estado>
      let mueve = false
      for (const n of TODOS) {
        const meta = est[n] === 'caido' ? 0 : datos.current.luz[n] ?? 0.85
        const dif = meta - actual[n]
        if (Math.abs(dif) > 0.004) {
          actual[n] += quieto ? dif : dif * Math.min(1, dt / 320)
          mueve = true
        }
      }
      const titila = !quieto && TODOS.some((n) => est[n] === 'lento' || est[n] === 'ataque')
      const f = JSON.stringify(est)
      if (mueve || f !== firma || (titila && t - ultimaBase > 90)) {
        firma = f
        ultimaBase = t
        gb.setTransform(1, 0, 0, 1, 0, 0)
        gb.clearRect(0, 0, base.width, base.height)
        gb.setTransform(v.k * v.d, 0, 0, v.k * v.d, v.dx * v.d, v.dy * v.d)
        dibujarBase(gb, actual, est, t)
      }
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.clearRect(0, 0, cv.width, cv.height)
      g.drawImage(base, 0, 0)
      g.setTransform(v.k * v.d, 0, 0, v.k * v.d, v.dx * v.d, v.dy * v.d)

      // Paquetes viajando por las vías
      const reloj = quieto ? 1500 : t
      RUTAS.forEach(({ b, puntos }, r) => {
        const fl = FLUJO[est[b]]
        g.fillStyle = fl.color
        for (let i = 0; i < fl.cuantos; i++) {
          let p = ((reloj / 5200) * fl.vel + i / fl.cuantos + r * 0.13) % 1
          if (est[b] === 'ok' && i % 2) p = 1 - p
          for (let c = 0; c < 4; c++) {
            const [x, y] = enRuta(puntos, Math.max(0, Math.min(1, p - c * 0.012)))
            g.globalAlpha = 1 - c * 0.24
            g.beginPath()
            g.arc(x, y, 2.9 - c * 0.45, 0, 7)
            g.fill()
          }
        }
        g.globalAlpha = 1
        // Marca del corte
        if (est[b] === 'caido' || est[b] === 'aislado') {
          const [x, y] = enRuta(puntos, 0.62)
          g.strokeStyle = est[b] === 'caido' ? '#ff5247' : '#6f9dff'
          g.lineWidth = 3
          g.beginPath()
          g.moveTo(x - 6, y - 6)
          g.lineTo(x + 6, y + 6)
          g.moveTo(x + 6, y - 6)
          g.lineTo(x - 6, y + 6)
          g.stroke()
        }
      })

      // Onda en los nodos con problemas
      for (const n of TODOS) {
        if (est[n] !== 'caido' && est[n] !== 'ataque') continue
        const [x, y] = iso(NODOS[n].x, NODOS[n].y)
        for (const fase of [0, 0.5]) {
          const p = quieto ? 0.6 : (t / 1900 + fase) % 1
          g.globalAlpha = (1 - p) * 0.8
          g.strokeStyle = '#ff5247'
          g.lineWidth = 2
          g.beginPath()
          g.ellipse(x, y, 20 + p * 95, 10 + p * 47, 0, 0, 7)
          g.stroke()
        }
        g.globalAlpha = 1
      }
    }
    id = requestAnimationFrame(cuadro)
    return () => {
      cancelAnimationFrame(id)
      ro.disconnect()
    }
  }, [])

  return (
    <div ref={caja} className={s.ciudad}>
      <canvas ref={lienzo} aria-hidden="true" />
      {TODOS.map((n) => {
        const e = etiquetas[n]
        if (!e) return null
        const f = n === 'central' ? 0 : 1.75
        const [x, y] = iso(NODOS[n].x - f, NODOS[n].y - f, NODOS[n].alto + (n === 'central' || n === 'proveedor' ? 42 : 14))
        return (
          <button
            key={n}
            type="button"
            className={`${s.etiqueta} ${s['tono_' + (e.tono ?? 'normal')]} ${foco === n ? s.enFoco : ''}`}
            style={{ left: vista.dx + x * vista.k, top: Math.max(48, vista.dy + y * vista.k) }}
            onClick={() => onNodo?.(n)}
            disabled={!onNodo}
          >
            <b>{e.titulo}</b>
            {e.detalle && <span>{e.detalle}</span>}
            {e.barra !== undefined && (
              <i className={s.mecha}>
                <i style={{ transform: `scaleX(${e.barra})` }} />
              </i>
            )}
          </button>
        )
      })}
    </div>
  )
}
