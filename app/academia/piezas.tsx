'use client'

// Piezas compartidas: salida de terminal, opciones y línea de comandos.

import { useEffect, useMemo, useRef, useState } from 'react'
import { EQUIPOS, type IdEquipo, type Linea } from './datos/comandos'
import { barajar } from './motor'
import s from './academia.module.css'

// modo "explicar": tocar una línea muestra su significado.
// modo "elegir": tocar una línea la propone como respuesta.
export function Salida({ lineas, modo = 'explicar', marcadas = [], falladas = [], onLinea, abierta = false }: {
  lineas: Linea[]
  modo?: 'explicar' | 'elegir' | 'plano'
  marcadas?: number[]
  falladas?: number[]
  onLinea?: (i: number) => void
  abierta?: boolean
}) {
  const [vista, setVista] = useState<number | null>(null)
  return (
    <div className={s.salida}>
      {lineas.map((l, i) => {
        const tocable = modo === 'elegir' ? !!l.texto.trim() : modo === 'explicar' && !!l.nota
        const muestra = modo !== 'plano' && l.nota && (abierta || vista === i || marcadas.includes(i))
        // Las filas de tabla conservan sus columnas (se deslizan); el resto baja de línea.
        const clase = `${s.linea} ${/\S {3,}\S/.test(l.texto) ? '' : s.texto} ${marcadas.includes(i) ? s.marcada : ''} ${falladas.includes(i) ? s.fallada : ''}`
        return (
          <div key={i} className={s.fila} style={{ animationDelay: `${Math.min(i * 35, 350)}ms` }}>
            {tocable ? (
              <button
                type="button"
                className={`${clase} ${s.tocable}`}
                aria-expanded={modo === 'explicar' ? !!muestra : undefined}
                onClick={() => {
                  if (modo === 'explicar') setVista(vista === i ? null : i)
                  onLinea?.(i)
                }}
              >
                {l.texto}
              </button>
            ) : (
              <div className={clase}>{l.texto || ' '}</div>
            )}
            {muestra && <p className={s.nota}>{l.nota}</p>}
          </div>
        )
      })}
    </div>
  )
}

// Opciones barajadas; acepta las teclas 1, 2 y 3.
export function Opciones({ correcta, malas, onElegir, bloqueada }: {
  correcta: string
  malas: string[]
  onElegir: (bien: boolean, texto: string) => void
  bloqueada?: boolean
}) {
  const lista = useMemo(() => barajar([correcta, ...malas]), [correcta]) // eslint-disable-line react-hooks/exhaustive-deps
  const [elegida, setElegida] = useState<string | null>(null)
  const cerrada = bloqueada || elegida !== null
  const elegir = (t: string) => {
    if (cerrada) return
    setElegida(t)
    onElegir(t === correcta, t)
  }
  const ref = useRef(elegir)
  ref.current = elegir
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return
      const t = lista[Number(e.key) - 1]
      if (t) ref.current(t)
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [lista])
  return (
    <div className={s.opciones}>
      {lista.map((t, i) => (
        <button
          key={t}
          type="button"
          disabled={cerrada}
          className={`${s.opcion} ${cerrada && t === correcta ? s.correcta : ''} ${elegida === t && t !== correcta ? s.incorrecta : ''}`}
          onClick={() => elegir(t)}
        >
          <kbd>{i + 1}</kbd>
          <span>{t}</span>
        </button>
      ))}
    </div>
  )
}

export function Consola({ equipo, onEnviar, prompt, enfocar = true, historial }: {
  equipo: IdEquipo
  onEnviar: (texto: string) => boolean | void // true = limpiar
  prompt?: string
  enfocar?: boolean
  historial?: string[]
}) {
  const [texto, setTexto] = useState('')
  const [pos, setPos] = useState(-1)
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    // En celular no se abre el teclado solo: taparía el ejercicio.
    if (enfocar && matchMedia('(pointer: fine)').matches) ref.current?.focus({ preventScroll: true })
  }, [equipo, enfocar])
  return (
    <form
      className={s.consola}
      onSubmit={(e) => {
        e.preventDefault()
        if (!texto.trim()) return
        if (onEnviar(texto)) setTexto('')
        setPos(-1)
      }}
    >
      <label>
        <span className={s.prompt}>{prompt ?? EQUIPOS[equipo].prompt}</span>
        <input
          ref={ref}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (!historial?.length || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return
            e.preventDefault()
            const p = Math.max(-1, Math.min(historial.length - 1, pos + (e.key === 'ArrowUp' ? 1 : -1)))
            setPos(p)
            setTexto(p < 0 ? '' : historial[historial.length - 1 - p])
          }}
          aria-label={`Comando en ${EQUIPOS[equipo].nombre}`}
          placeholder="escribe el comando"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
        />
      </label>
      <button type="submit" className={s.enviar}>Enter</button>
    </form>
  )
}
