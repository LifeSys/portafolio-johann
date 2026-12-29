'use client'

// Sesión de entrenamiento: aprender, escribir de memoria, encontrar la falla, decidir y unir parejas.

import { useEffect, useMemo, useRef, useState } from 'react'
import { EQUIPOS, PAREJAS, type Comando } from './datos/comandos'
import { barajar, coincide, pistaDeError, sonar } from './motor'
import { Consola, Opciones, Salida } from './piezas'
import s from './academia.module.css'

type Tipo = 'aprender' | 'escribir' | 'leer' | 'decidir'
type Paso = { tipo: Tipo; c: Comando; vuelta?: boolean } | { tipo: 'parejas'; nivel: number }
export type Resultado = { ids: Record<string, boolean>; xp: number; bien: number; total: number }

const tieneFalla = (c: Comando) => c.salida.some((l) => l.clave)

function armar(comandos: Comando[], modo: 'nuevos' | 'repaso' | 'examen', nivel: number): Paso[] {
  if (modo === 'examen') return barajar(comandos).map((c, i) => ({ tipo: i % 2 && tieneFalla(c) ? 'leer' : i % 3 ? 'escribir' : 'decidir', c }))
  if (modo === 'repaso')
    return barajar(comandos).flatMap((c, i): Paso[] => [{ tipo: 'escribir', c }, { tipo: i % 2 && tieneFalla(c) ? 'leer' : 'decidir', c }])
  return [
    ...comandos.flatMap((c): Paso[] => [{ tipo: 'aprender', c }, { tipo: 'escribir', c }]),
    { tipo: 'parejas', nivel },
    ...barajar(comandos).flatMap((c): Paso[] => [...(tieneFalla(c) ? [{ tipo: 'leer' as const, c }] : []), { tipo: 'decidir', c }]),
  ]
}

const TITULO: Record<Paso['tipo'], string> = {
  aprender: 'Comando nuevo',
  escribir: 'Escríbelo de memoria',
  leer: 'Encuentra la línea clave',
  decidir: '¿Qué harías?',
  parejas: 'Une las parejas',
}

export default function Sesion({ comandos, modo, nivel, onFin }: {
  comandos: Comando[]
  modo: 'nuevos' | 'repaso' | 'examen'
  nivel: number
  onFin: (r: Resultado) => void
}) {
  const [pasos, setPasos] = useState(() => armar(comandos, modo, nivel))
  const [i, setI] = useState(0)
  const [combo, setCombo] = useState(0)
  const cuenta = useRef<Resultado>({ ids: {}, xp: 0, bien: 0, total: 0 })
  const paso = pasos[i]

  const resolver = (bien: boolean) => {
    const r = cuenta.current
    if (paso.tipo !== 'aprender') {
      const vuelta = 'vuelta' in paso && paso.vuelta
      if (!vuelta) {
        r.total++
        if (bien) r.bien++
        if ('c' in paso) r.ids[paso.c.id] = (r.ids[paso.c.id] ?? true) && bien
      }
      if (bien) r.xp += vuelta ? 4 : 10 + Math.min(combo, 5) * 2
      setCombo(bien ? combo + 1 : 0)
      // Lo fallado vuelve al final, una sola vez.
      if (!bien && !vuelta && 'c' in paso && modo !== 'examen') setPasos([...pasos, { ...paso, vuelta: true }])
    }
  }
  const seguir = () => {
    if (i + 1 >= pasos.length) onFin(cuenta.current)
    else setI(i + 1)
  }

  return (
    <section className={s.sesion}>
      <div className={s.progreso} role="progressbar" aria-valuenow={i} aria-valuemin={0} aria-valuemax={pasos.length} aria-label="Avance de la sesión">
        <i style={{ transform: `scaleX(${i / pasos.length})` }} />
      </div>
      <header className={s.pasoCabeza}>
        <h2>{TITULO[paso.tipo]}</h2>
        {combo > 1 && <span className={s.combo}>{combo} seguidas</span>}
      </header>
      <div key={i} className={s.paso}>
        {paso.tipo === 'aprender' && <Aprender c={paso.c} onSeguir={seguir} />}
        {paso.tipo === 'escribir' && <Escribir c={paso.c} examen={modo === 'examen'} onResolver={resolver} onSeguir={seguir} />}
        {paso.tipo === 'leer' && <Leer c={paso.c} onResolver={resolver} onSeguir={seguir} />}
        {paso.tipo === 'decidir' && <Decidir c={paso.c} onResolver={resolver} onSeguir={seguir} />}
        {paso.tipo === 'parejas' && <Parejas nivel={paso.nivel} onResolver={resolver} onSeguir={seguir} />}
      </div>
    </section>
  )
}

export function Seguir({ onClick, children = 'Continuar' }: { onClick: () => void; children?: React.ReactNode }) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
    ref.current?.scrollIntoView({ block: 'nearest' })
  }, [])
  return <button ref={ref} type="button" className={s.principal} onClick={onClick}>{children}</button>
}

export function Riesgo({ c }: { c: Comando }) {
  return <span className={c.cambio ? s.cambio : s.consulta}>{c.cambio ? 'Cambia algo' : 'Solo mira'}</span>
}

export function FichaComando({ c }: { c: Comando }) {
  return (
    <>
      <div className={s.meta}>
        <span>{EQUIPOS[c.equipo].nombre}</span>
        <Riesgo c={c} />
      </div>
      <p className={s.comandoGrande}>{c.cmd}</p>
      <p className={s.idea}>{c.sirve}.</p>
      <p className={s.apoyo}><b>Cuándo:</b> {c.cuando}</p>
      <Salida lineas={c.salida} />
      <p className={s.apoyo}>Toca las líneas subrayadas para ver qué significan.</p>
    </>
  )
}

function Aprender({ c, onSeguir }: { c: Comando; onSeguir: () => void }) {
  return (
    <>
      <FichaComando c={c} />
      <button type="button" className={s.principal} onClick={onSeguir}>Ahora lo escribo yo</button>
    </>
  )
}

function Escribir({ c, examen, onResolver, onSeguir }: { c: Comando; examen: boolean; onResolver: (b: boolean) => void; onSeguir: () => void }) {
  const [error, setError] = useState('')
  const [fallos, setFallos] = useState(0)
  const [letras, setLetras] = useState(0)
  const [hecho, setHecho] = useState(false)
  const terminar = (bien: boolean) => {
    setHecho(true)
    onResolver(bien)
    sonar(bien ? 'bien' : 'mal')
  }
  const enviar = (t: string) => {
    if (coincide(t, c.cmd, c.equipo)) {
      terminar(letras < c.cmd.length / 2)
      return true
    }
    sonar('mal')
    setFallos(fallos + 1)
    if (examen && fallos >= 1) terminar(false)
    else setError(pistaDeError(t, c.cmd))
  }
  const pista = c.cmd.split('').map((ch, k) => (k < letras || ch === ' ' ? ch : '·')).join('')
  return (
    <>
      <div className={s.meta}><span>{EQUIPOS[c.equipo].nombre}</span></div>
      <p className={s.idea}>{c.pide}</p>
      {hecho ? (
        <>
          <div className={s.pantalla}>
            <p className={s.eco}><span>{EQUIPOS[c.equipo].prompt}</span> {c.cmd}</p>
            <Salida lineas={c.salida} />
          </div>
          <Seguir onClick={onSeguir} />
        </>
      ) : (
        <>
          <Consola equipo={c.equipo} onEnviar={enviar} />
          <p className={s.error} role="status">{error}</p>
          {letras > 0 && <p className={s.pista}>{pista}</p>}
          {!examen && (
            <div className={s.acciones}>
              <button type="button" className={s.secundario} onClick={() => setLetras(Math.min(c.cmd.length, letras + Math.max(3, Math.ceil(c.cmd.length / 5))))}>
                {letras ? 'Más pista' : 'Dame una pista'}
              </button>
              {(fallos > 1 || letras >= c.cmd.length) && (
                <button type="button" className={s.secundario} onClick={() => terminar(false)}>Ver respuesta</button>
              )}
            </div>
          )}
          {examen && <p className={s.apoyo}>Examen: tienes dos intentos y no hay pistas.</p>}
        </>
      )}
    </>
  )
}

function Leer({ c, onResolver, onSeguir }: { c: Comando; onResolver: (b: boolean) => void; onSeguir: () => void }) {
  const buena = c.salida.findIndex((l) => l.clave)
  const [mal, setMal] = useState<number[]>([])
  const [hecho, setHecho] = useState(false)
  const tocar = (i: number) => {
    if (hecho || mal.includes(i)) return
    if (i === buena) {
      setHecho(true)
      onResolver(mal.length === 0)
      sonar('bien')
    } else {
      sonar('mal')
      const m = [...mal, i]
      setMal(m)
      if (m.length > 1) {
        setHecho(true)
        onResolver(false)
      }
    }
  }
  return (
    <>
      <p className={s.idea}>{c.pide}</p>
      <p className={s.apoyo}>Toca la línea que explica o demuestra el problema.</p>
      <div className={s.pantalla}>
        <p className={s.eco}><span>{EQUIPOS[c.equipo].prompt}</span> {c.cmd}</p>
        <Salida lineas={c.salida} modo={hecho ? 'explicar' : 'elegir'} marcadas={hecho ? [buena] : []} falladas={mal} onLinea={tocar} />
      </div>
      {!hecho && mal.length > 0 && <p className={s.error} role="status">Esa no es la que manda. Te queda un intento.</p>}
      {hecho && <Seguir onClick={onSeguir} />}
    </>
  )
}

function Decidir({ c, onResolver, onSeguir }: { c: Comando; onResolver: (b: boolean) => void; onSeguir: () => void }) {
  const [bien, setBien] = useState<boolean | null>(null)
  return (
    <>
      <div className={s.pantalla}>
        <p className={s.eco}><span>{EQUIPOS[c.equipo].prompt}</span> {c.cmd}</p>
        <Salida lineas={c.salida} modo="plano" />
      </div>
      <p className={s.idea}>{c.pregunta}</p>
      <Opciones
        correcta={c.correcta}
        malas={c.malas}
        onElegir={(b) => {
          setBien(b)
          onResolver(b)
          sonar(b ? 'bien' : 'mal')
        }}
      />
      {bien !== null && (
        <>
          <p className={bien ? s.porqueBien : s.porqueMal} role="status"><b>{bien ? 'Correcto.' : 'No era esa.'}</b> {c.porque}</p>
          <Seguir onClick={onSeguir} />
        </>
      )}
    </>
  )
}

function Parejas({ nivel, onResolver, onSeguir }: { nivel: number; onResolver: (b: boolean) => void; onSeguir: () => void }) {
  const mazo = useMemo(() => barajar(PAREJAS[nivel]).slice(0, 5), [nivel])
  const izq = useMemo(() => barajar(mazo.map((_, k) => k)), [mazo])
  const der = useMemo(() => barajar(mazo.map((_, k) => k)), [mazo])
  const [sel, setSel] = useState<{ lado: 0 | 1; k: number } | null>(null)
  const [listas, setListas] = useState<number[]>([])
  const [mal, setMal] = useState<string>('')
  const fallos = useRef(0)
  const tocar = (lado: 0 | 1, k: number) => {
    setMal('')
    if (!sel || sel.lado === lado) {
      setSel({ lado, k })
      return sonar('toque')
    }
    setSel(null)
    if (sel.k === k) {
      const l = [...listas, k]
      setListas(l)
      sonar('bien')
      if (l.length === mazo.length) onResolver(fallos.current < 2)
    } else {
      fallos.current++
      setMal(`${lado}-${k}`)
      sonar('mal')
    }
  }
  const boton = (lado: 0 | 1) => (k: number) => (
    <button
      key={k}
      type="button"
      disabled={listas.includes(k)}
      aria-pressed={sel?.lado === lado && sel.k === k}
      className={`${s.pareja} ${listas.includes(k) ? s.unida : ''} ${mal === `${lado}-${k}` ? s.incorrecta : ''}`}
      onClick={() => tocar(lado, k)}
    >
      {mazo[k][lado]}
    </button>
  )
  return (
    <>
      <p className={s.apoyo}>Toca un término y después su significado.</p>
      <div className={s.parejas}>
        <div>{izq.map(boton(0))}</div>
        <div>{der.map(boton(1))}</div>
      </div>
      {listas.length === mazo.length && <Seguir onClick={onSeguir} />}
    </>
  )
}
