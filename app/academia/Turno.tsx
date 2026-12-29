'use client'

// Turno en vivo: tres minutos de alertas simultáneas. Se gana priorizando bien, no solo sabiendo.

import { useEffect, useRef, useState } from 'react'
import { EQUIPOS, type Comando } from './datos/comandos'
import { barajar, sonar } from './motor'
import { Opciones, Salida } from './piezas'
import { NOMBRE_NODO, TODOS, type Estado, type Etiqueta, type Nodo } from './Ciudad'
import s from './academia.module.css'

const DURACION = 180
const PLAZO = { P1: 45, P2: 65, P3: 90 }
const PUNTOS = { P1: 150, P2: 100, P3: 60 }
type Prioridad = keyof typeof PLAZO
type Alerta = { nodo: Nodo; c: Comando; prioridad: Prioridad; queda: number }
type Juego = { t: number; alertas: Alerta[]; vidas: number; puntos: number; combo: number; resueltas: number; prox: number; caidos: Nodo[] }

export type FinTurno = { puntos: number; resueltas: number; fallos: { c: Comando; motivo: string }[]; ids: Record<string, boolean> }

const prioridadDe = (n: Nodo): Prioridad => (n === 'hospital' || n === 'proveedor' ? 'P1' : n === 'servidores' || n === 'oficinas' ? 'P2' : 'P3')
const inicio = (): Juego => ({ t: DURACION, alertas: [], vidas: 3, puntos: 0, combo: 0, resueltas: 0, prox: 1, caidos: [] })

export default function Turno({ comandos, onCiudad, onFin, elegir }: {
  comandos: Comando[]
  onCiudad: (estados: Partial<Record<Nodo, Estado>>, etiquetas: Partial<Record<Nodo, Etiqueta>>, foco: Nodo | null) => void
  onFin: (r: FinTurno) => void
  elegir: React.RefObject<((n: Nodo) => void) | null>
}) {
  const [listo, setListo] = useState(false)
  const [j, setJ] = useState(inicio)
  const [foco, setFoco] = useState<Nodo | null>(null)
  const [respuesta, setRespuesta] = useState<{ bien: boolean; c: Comando } | null>(null)
  const mazo = useRef<Comando[]>([])
  const fallos = useRef<FinTurno['fallos']>([])
  const ids = useRef<Record<string, boolean>>({})
  const juego = useRef(j)
  const acabado = useRef(false)

  const poner = (n: Juego) => {
    juego.current = n
    setJ(n)
  }

  useEffect(() => {
    if (!listo) return
    let antes = performance.now()
    const id = setInterval(() => {
      const ahora = performance.now()
      const dt = Math.min(1, (ahora - antes) / 1000)
      antes = ahora
      if (document.hidden || acabado.current) return
      const g = juego.current
      let { vidas, combo, prox, caidos } = g
      const vivas: Alerta[] = []
      for (const a of g.alertas) {
        const queda = a.queda - dt
        if (queda > 0) vivas.push({ ...a, queda })
        else {
          vidas--
          combo = 0
          caidos = [...caidos, a.nodo]
          fallos.current.push({ c: a.c, motivo: `Se venció el plazo en ${NOMBRE_NODO[a.nodo]}` })
          ids.current[a.c.id] = false
          sonar('caida')
        }
      }
      prox -= dt
      const libres = TODOS.filter((n) => n !== 'central' && !caidos.includes(n) && !vivas.some((a) => a.nodo === n))
      if (prox <= 0 && vivas.length < 4 && libres.length) {
        const nodo = libres[Math.floor(Math.random() * libres.length)]
        if (!mazo.current.length) mazo.current = barajar(comandos)
        const prioridad = prioridadDe(nodo)
        vivas.push({ nodo, c: mazo.current.pop()!, prioridad, queda: PLAZO[prioridad] })
        prox = 7 + (g.t / DURACION) * 9 // cada vez más seguido
        sonar('alerta')
      }
      const n = { ...g, t: g.t - dt, alertas: vivas, vidas, combo, prox, caidos }
      poner(n)
      if (n.t <= 0 || n.vidas <= 0) {
        acabado.current = true
        onFin({ puntos: n.puntos, resueltas: n.resueltas, fallos: fallos.current, ids: ids.current })
      }
    }, 200)
    return () => clearInterval(id)
  }, [listo]) // eslint-disable-line react-hooks/exhaustive-deps

  const actual = j.alertas.find((a) => a.nodo === foco)

  useEffect(() => {
    elegir.current = (n) => {
      if (juego.current.alertas.some((a) => a.nodo === n)) {
        setFoco(n)
        setRespuesta(null)
      }
    }
    return () => void (elegir.current = null)
  }, [elegir])

  useEffect(() => {
    const est: Partial<Record<Nodo, Estado>> = {}
    const eti: Partial<Record<Nodo, Etiqueta>> = {}
    for (const n of j.caidos) {
      est[n] = 'caido'
      eti[n] = { titulo: NOMBRE_NODO[n], detalle: 'Sin servicio', tono: 'apagado' }
    }
    for (const a of j.alertas) {
      est[a.nodo] = a.c.nivel > 3 ? 'ataque' : 'lento'
      eti[a.nodo] = { titulo: `${a.prioridad} ${NOMBRE_NODO[a.nodo]}`, detalle: `${Math.ceil(a.queda)} s`, tono: a.prioridad === 'P1' ? 'grave' : 'alerta', barra: a.queda / PLAZO[a.prioridad] }
    }
    onCiudad(est, eti, foco)
  }, [j, foco]) // eslint-disable-line react-hooks/exhaustive-deps

  const responder = (a: Alerta, bien: boolean) => {
    const g = juego.current
    sonar(bien ? 'bien' : 'mal')
    if (bien) {
      ids.current[a.c.id] ??= true
      poner({ ...g, alertas: g.alertas.filter((x) => x.nodo !== a.nodo), combo: g.combo + 1, resueltas: g.resueltas + 1, puntos: g.puntos + Math.round(PUNTOS[a.prioridad] * (1 + Math.min(g.combo, 5) * 0.2)) })
    } else {
      ids.current[a.c.id] = false
      fallos.current.push({ c: a.c, motivo: 'Decisión equivocada' })
      // El error cuesta tiempo y la alerta cambia por otra: hay que volver a leer.
      if (!mazo.current.length) mazo.current = barajar(comandos)
      const c = mazo.current.pop()!
      poner({ ...g, combo: 0, alertas: g.alertas.map((x) => (x.nodo === a.nodo ? { ...x, c, queda: Math.max(4, x.queda - 10) } : x)) })
    }
    setRespuesta({ bien, c: a.c })
    setFoco(null)
  }

  if (!listo)
    return (
      <section className={s.bloque}>
        <h2>Turno en vivo</h2>
        <p className={s.idea}>Tres minutos. Las alertas llegan juntas y cada una tiene su plazo.</p>
        <ul className={s.reglas}>
          <li><b>P1</b> hospital y proveedor: 45 segundos, 150 puntos.</li>
          <li><b>P2</b> servidores y oficinas: 65 segundos, 100 puntos.</li>
          <li><b>P3</b> barrios: 90 segundos, 60 puntos.</li>
          <li>Si una alerta vence, la zona se apaga. A la tercera termina el turno.</li>
          <li>Una mala decisión te quita 10 segundos en esa zona.</li>
        </ul>
        <button type="button" className={s.principal} onClick={() => setListo(true)}>Recibir el turno</button>
      </section>
    )

  const min = Math.floor(Math.max(0, j.t) / 60)
  const seg = String(Math.floor(Math.max(0, j.t) % 60)).padStart(2, '0')
  return (
    <section className={s.bloque}>
      <div className={s.marcador}>
        <span><b>{min}:{seg}</b> restante</span>
        <span><b>{j.puntos}</b> puntos</span>
        <span><b>{3 - j.vidas}/3</b> caídas</span>
        {j.combo > 1 && <span className={s.combo}>{j.combo} seguidas</span>}
      </div>
      <div className={s.cola}>
        {[...j.alertas].sort((a, b) => a.queda - b.queda).map((a) => (
          <button
            key={a.nodo}
            type="button"
            className={`${s.alerta} ${s['p_' + a.prioridad]}`}
            aria-pressed={foco === a.nodo}
            onClick={() => elegir.current?.(a.nodo)}
          >
            <b>{a.prioridad}</b>
            <span>{NOMBRE_NODO[a.nodo]}</span>
            <em>{Math.ceil(a.queda)} s</em>
          </button>
        ))}
      </div>
      {respuesta && !actual && (
        <p className={respuesta.bien ? s.porqueBien : s.porqueMal} role="status">
          <b>{respuesta.bien ? 'Resuelto.' : `Era: ${respuesta.c.correcta}.`}</b> {respuesta.c.porque}
        </p>
      )}
      {actual ? (
        <div key={actual.nodo + actual.c.id} className={s.paso}>
          <div className={s.pantalla}>
            <p className={s.eco}><span>{EQUIPOS[actual.c.equipo].prompt}</span> {actual.c.cmd}</p>
            <Salida lineas={actual.c.salida} modo="plano" />
          </div>
          <p className={s.idea}>{actual.c.pregunta}</p>
          <Opciones correcta={actual.c.correcta} malas={actual.c.malas} onElegir={(b) => responder(actual, b)} />
        </div>
      ) : (
        <p className={s.vacio}>{j.alertas.length ? 'Elige una alerta en la ciudad o en la lista.' : 'Todo tranquilo. Por ahora.'}</p>
      )}
    </section>
  )
}
