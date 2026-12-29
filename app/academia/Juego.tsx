'use client'

// Pantalla principal: la ciudad siempre visible y un panel con el modo de juego activo.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Ciudad, { NOMBRE_NODO, TODOS, type Estado, type Etiqueta, type Nodo } from './Ciudad'
import { COMANDOS, EQUIPOS, NIVELES, type Comando } from './datos/comandos'
import { CASOS, type Caso } from './datos/casos'
import { abierto, activarSonido, AVANCE_INICIAL, barajar, calificar, cargar, delNivel, dominio, guardar, nivelActual, normalizar, nuevos, pendientes, rango, sonar, sumar, type Avance } from './motor'
import Sesion, { FichaComando, Riesgo, type Resultado } from './Sesion'
import Turno, { type FinTurno } from './Turno'
import Investigacion from './Investigacion'
import s from './academia.module.css'

type Vista =
  | { v: 'inicio' }
  | { v: 'nivel'; n: number }
  | { v: 'sesion'; modo: 'nuevos' | 'repaso' | 'examen'; n: number; comandos: Comando[] }
  | { v: 'resultado'; r: Resultado; modo: 'nuevos' | 'repaso' | 'examen'; n: number }
  | { v: 'turno' }
  | { v: 'finTurno'; r: FinTurno; record: boolean }
  | { v: 'casos' }
  | { v: 'caso'; caso: Caso }
  | { v: 'comandos' }

const ZONA_NIVEL: Record<number, Nodo> = { 1: 'norte', 2: 'sur', 3: 'proveedor', 4: 'oficinas', 5: 'servidores', 6: 'hospital' }
const PARA_APROBAR = 8

export default function Juego() {
  const [a, setA] = useState<Avance>(AVANCE_INICIAL)
  const [cargado, setCargado] = useState(false)
  const [vista, setVista] = useState<Vista>({ v: 'inicio' })
  const [intento, setIntento] = useState(0)
  const [ciudad, setCiudad] = useState<{ est: Partial<Record<Nodo, Estado>>; eti: Partial<Record<Nodo, Etiqueta>>; foco: Nodo | null }>({ est: {}, eti: {}, foco: null })
  const elegirAlerta = useRef<((n: Nodo) => void) | null>(null)
  const panel = useRef<HTMLElement>(null)

  useEffect(() => {
    setA(cargar())
    setCargado(true)
  }, [])
  useEffect(() => {
    if (cargado) guardar(a)
    activarSonido(a.sonido)
  }, [a, cargado])

  const ir = (v: Vista) => {
    setVista(v)
    setIntento((k) => k + 1)
    setCiudad({ est: {}, eti: {}, foco: null })
    panel.current?.scrollTo({ top: 0 })
    window.scrollTo({ top: 0, behavior: 'instant' }) // en celular se desplaza la página entera
  }
  const onCiudad = useCallback((est, eti, foco) => setCiudad({ est, eti, foco }), [])

  const enJuego = vista.v === 'turno' || vista.v === 'caso'
  const luz = useMemo(() => {
    if (enJuego) return {}
    const l: Partial<Record<Nodo, number>> = { central: 0.5 }
    // Con cero avance queda una luz tenue: la ciudad se enciende con lo aprendido.
    for (const { n } of NIVELES) l[ZONA_NIVEL[n]] = 0.1 + dominio(a, n) * 0.88
    return l
  }, [a, enJuego])

  const etiquetas = useMemo(() => {
    if (enJuego) return ciudad.eti
    const e: Partial<Record<Nodo, Etiqueta>> = {}
    for (const x of NIVELES) {
      if (vista.v === 'sesion' && vista.n !== x.n) continue
      const libre = abierto(a, x.n)
      e[ZONA_NIVEL[x.n]] = { titulo: `${x.n}. ${x.nombre}`, detalle: libre ? `${Math.round(dominio(a, x.n) * 100)}% encendido` : 'Cerrado', tono: libre ? 'normal' : 'apagado' }
    }
    return e
  }, [a, enJuego, ciudad.eti, vista])

  const disponibles = useMemo(() => COMANDOS.filter((x) => abierto(a, x.nivel)), [a])
  const porRepasar = pendientes(a)
  const actual = nivelActual(a)
  const g = rango(a.xp)

  const estudiar = (n: number) => {
    const lista = nuevos(a, n).slice(0, 3)
    if (lista.length) ir({ v: 'sesion', modo: 'nuevos', n, comandos: lista })
    else ir({ v: 'sesion', modo: 'repaso', n, comandos: barajar(delNivel(n)).slice(0, 6) })
  }
  const repasar = () => ir({ v: 'sesion', modo: 'repaso', n: actual, comandos: barajar(porRepasar).slice(0, 8) })
  const examinar = (n: number) => ir({ v: 'sesion', modo: 'examen', n, comandos: barajar(delNivel(n)).slice(0, 10) })

  const finSesion = (r: Resultado, modo: 'nuevos' | 'repaso' | 'examen', n: number) => {
    let x = sumar(a, r.xp)
    for (const [id, bien] of Object.entries(r.ids)) {
      // Fallar en el examen algo que nunca estudiaste no cuenta como estudiado.
      if (modo === 'examen' && !bien && !x.fichas[id]) continue
      x = calificar(x, id, bien)
    }
    if (modo === 'examen' && r.bien >= PARA_APROBAR && !x.examenes.includes(n)) x = { ...x, examenes: [...x.examenes, n] }
    setA(x)
    sonar('victoria')
    ir({ v: 'resultado', r, modo, n })
  }

  const finTurno = (r: FinTurno) => {
    let x = sumar(a, Math.round(r.puntos / 5))
    // El turno solo devuelve a repaso lo fallado que ya habías estudiado.
    for (const [id, bien] of Object.entries(r.ids)) if (!bien && x.fichas[id]) x = calificar(x, id, false)
    const record = r.puntos > a.record
    if (record) x = { ...x, record: r.puntos }
    setA(x)
    sonar(record ? 'victoria' : 'bien')
    ir({ v: 'finTurno', r, record })
  }

  const finCaso = (caso: Caso, estrellas: number, xp: number) => {
    const antes = a.casos[caso.id] ?? 0
    // Repetir un caso ya resuelto da menos puntos.
    const x = sumar(a, antes ? Math.round(xp / 4) : xp)
    setA({ ...x, casos: { ...x.casos, [caso.id]: Math.max(antes, estrellas) } })
  }

  const salir = () => {
    if ((vista.v === 'sesion' || vista.v === 'turno') && !confirm('Si sales ahora pierdes el avance de esta partida. ¿Salir?')) return
    ir(vista.v === 'caso' ? { v: 'casos' } : vista.v === 'sesion' ? { v: 'nivel', n: vista.n } : { v: 'inicio' })
  }

  const alTocar = (n: Nodo) => {
    if (vista.v === 'turno') return elegirAlerta.current?.(n)
    const nivel = NIVELES.find((x) => ZONA_NIVEL[x.n] === n)
    if (nivel) ir({ v: 'nivel', n: nivel.n })
  }

  return (
    <main className={`${s.sala} ${vista.v === 'inicio' ? '' : s.enTarea}`}>
      <div className={s.escena}>
        <Ciudad
          estados={ciudad.est}
          luz={luz}
          etiquetas={etiquetas}
          foco={vista.v === 'nivel' ? ZONA_NIVEL[vista.n] : ciudad.foco}
          onNodo={vista.v === 'sesion' || vista.v === 'caso' ? undefined : alTocar}
        />
      </div>

      <aside ref={panel} className={s.panel}>
        <div className={s.barra}>
          {vista.v === 'inicio' ? <span className={s.marca}>Turno Noche</span> : <button type="button" className={s.volver} onClick={salir}>← Volver</button>}
          <span className={s.racha}>{a.racha > 1 ? `${a.racha} días seguidos` : a.racha === 1 ? '1 día' : ''}</span>
          <button type="button" className={s.sonido} aria-pressed={a.sonido} onClick={() => setA({ ...a, sonido: !a.sonido })}>
            Sonido: {a.sonido ? 'sí' : 'no'}
          </button>
        </div>

        <div key={intento} className={s.contenido}>
          {vista.v === 'inicio' && (
            <>
              <h1>La ciudad se enciende con lo que aprendes</h1>
              <p className={s.idea}>Eres quien cuida la red de noche. Aprende cada comando, lee lo que responde y decide a tiempo.</p>
              <button type="button" className={s.principal} onClick={() => estudiar(actual)}>
                {a.xp === 0 ? 'Empezar mi primer turno' : `Seguir con ${NIVELES[actual - 1].nombre}`}
              </button>

              <div className={s.rango}>
                <div><b>{g.nombre}</b><span>{a.xp} puntos</span></div>
                <div className={s.progreso}><i style={{ transform: `scaleX(${g.parte})` }} /></div>
                {g.siguiente && <p>Faltan {g.falta} para {g.siguiente}</p>}
              </div>

              <nav className={s.modos} aria-label="Modos de juego">
                <button type="button" onClick={() => ir({ v: 'turno' })}>
                  <b>Turno en vivo</b>
                  <span>Tres minutos de alertas a la vez. Prioriza o se apaga la ciudad.</span>
                  <em>{a.record ? `Récord ${a.record}` : 'Sin récord'}</em>
                </button>
                <button type="button" onClick={() => ir({ v: 'casos' })}>
                  <b>Casos</b>
                  <span>Investiga fallas y ataques completos con la terminal.</span>
                  <em>{Object.keys(a.casos).length} de {CASOS.length}</em>
                </button>
                <button type="button" onClick={repasar} disabled={!porRepasar.length}>
                  <b>Repaso de hoy</b>
                  <span>{porRepasar.length ? 'Lo que estás por olvidar, justo a tiempo.' : 'Nada pendiente. Vuelve mañana.'}</span>
                  <em>{porRepasar.length}</em>
                </button>
                <button type="button" onClick={() => ir({ v: 'comandos' })}>
                  <b>Todos los comandos</b>
                  <span>Busca cualquiera y mira qué responde.</span>
                  <em>{COMANDOS.length}</em>
                </button>
              </nav>

              <h2>Tu ruta</h2>
              <ol className={s.niveles}>
                {NIVELES.map((x) => (
                  <li key={x.n}>
                    <button type="button" onClick={() => ir({ v: 'nivel', n: x.n })} className={abierto(a, x.n) ? '' : s.cerrado}>
                      <i>{x.n}</i>
                      <span><b>{x.nombre}</b>{x.resumen}</span>
                      <em>{abierto(a, x.n) ? `${Math.round(dominio(a, x.n) * 100)}%` : 'Cerrado'}</em>
                    </button>
                  </li>
                ))}
              </ol>
            </>
          )}

          {vista.v === 'nivel' && <Nivel a={a} n={vista.n} onEstudiar={estudiar} onExamen={examinar} />}

          {vista.v === 'sesion' && (
            <Sesion comandos={vista.comandos} modo={vista.modo} nivel={vista.n} onFin={(r) => finSesion(r, vista.modo, vista.n)} />
          )}

          {vista.v === 'resultado' && (
            <section className={s.bloque}>
              <h2>{vista.modo === 'examen' ? (vista.r.bien >= PARA_APROBAR ? 'Examen aprobado' : 'Todavía no') : 'Más luces encendidas'}</h2>
              <p className={s.idea}>{vista.r.bien} de {vista.r.total} a la primera. Ganaste {vista.r.xp} puntos.</p>
              {vista.modo === 'examen' && (
                <p>{vista.r.bien >= PARA_APROBAR ? (vista.n < 6 ? `Se abrió ${NIVELES[vista.n].nombre}.` : 'Completaste la ruta.') : `Necesitas ${PARA_APROBAR} de 10. Repasa lo de abajo y vuelve a intentarlo.`}</p>
              )}
              <ul className={s.repasoLista}>
                {Object.entries(vista.r.ids).map(([id, bien]) => {
                  const c = COMANDOS.find((x) => x.id === id)!
                  return <li key={id} className={bien ? s.bien : s.mal}><code>{c.cmd}</code><span>{bien ? c.sirve : `${a.fichas[id] ? 'Vuelve hoy al repaso' : 'Te falta aprenderlo'}. ${c.sirve}`}</span></li>
                })}
              </ul>
              <div className={s.acciones}>
                <button type="button" className={s.principal} onClick={() => estudiar(nivelActual(a))}>Otra ronda</button>
                <button type="button" className={s.secundario} onClick={() => ir({ v: 'inicio' })}>Ver la ciudad</button>
              </div>
            </section>
          )}

          {vista.v === 'turno' && <Turno comandos={disponibles} onCiudad={onCiudad} onFin={finTurno} elegir={elegirAlerta} />}

          {vista.v === 'finTurno' && (
            <section className={s.bloque}>
              <h2>{vista.record ? 'Nuevo récord' : 'Turno entregado'}</h2>
              <p className={s.idea}>{vista.r.puntos} puntos y {vista.r.resueltas} alertas resueltas.</p>
              {vista.r.fallos.length > 0 && (
                <>
                  <h3>Revisa esto antes del próximo turno</h3>
                  <ul className={s.repasoLista}>
                    {vista.r.fallos.map((f, i) => (
                      <li key={i} className={s.mal}><code>{f.c.cmd}</code><span>{f.motivo}. Lo correcto: {f.c.correcta}. {f.c.porque}</span></li>
                    ))}
                  </ul>
                </>
              )}
              <div className={s.acciones}>
                <button type="button" className={s.principal} onClick={() => ir({ v: 'turno' })}>Otro turno</button>
                <button type="button" className={s.secundario} onClick={() => ir({ v: 'inicio' })}>Ver la ciudad</button>
              </div>
            </section>
          )}

          {vista.v === 'casos' && (
            <section className={s.bloque}>
              <h2>Casos</h2>
              <p className={s.idea}>Investiga primero, decide después. Una orden peligrosa deja la ciudad a oscuras.</p>
              {(['NOC', 'SOC'] as const).map((area) => (
                <div key={area}>
                  <h3>{area === 'NOC' ? 'Fallas de red (NOC)' : 'Seguridad (SOC)'}</h3>
                  <ul className={s.listaCasos}>
                    {CASOS.filter((c) => c.area === area).map((c) => (
                      <li key={c.id}>
                        <button type="button" onClick={() => ir({ v: 'caso', caso: c })}>
                          <span className={s['chip_' + c.prioridad]}>{c.prioridad}</span>
                          <span><b>{c.titulo}</b>Nivel {c.nivel}, {Object.keys(c.zona).slice(0, 2).map((z) => NOMBRE_NODO[z as Nodo]).join(' y ')}</span>
                          <em aria-label={`${a.casos[c.id] ?? 0} de 3 estrellas`}>{'★'.repeat(a.casos[c.id] ?? 0)}<i>{'★'.repeat(3 - (a.casos[c.id] ?? 0))}</i></em>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          )}

          {vista.v === 'caso' && <Investigacion caso={vista.caso} onCiudad={onCiudad} onFin={(e, xp) => finCaso(vista.caso, e, xp)} />}

          {vista.v === 'comandos' && <Biblioteca a={a} />}
        </div>
      </aside>
    </main>
  )
}

function Nivel({ a, n, onEstudiar, onExamen }: { a: Avance; n: number; onEstudiar: (n: number) => void; onExamen: (n: number) => void }) {
  const x = NIVELES[n - 1]
  const libre = abierto(a, n)
  const faltan = nuevos(a, n).length
  return (
    <section className={s.bloque}>
      <div className={s.meta}><span>Nivel {n}</span><span>{x.area}</span></div>
      <h2>{x.nombre}</h2>
      <p className={s.idea}>{x.resumen}.</p>
      {libre ? (
        <div className={s.acciones}>
          <button type="button" className={s.principal} onClick={() => onEstudiar(n)}>{faltan ? `Aprender ${Math.min(3, faltan)} nuevos` : 'Practicar este nivel'}</button>
          <button type="button" className={s.secundario} onClick={() => onExamen(n)}>{a.examenes.includes(n) ? 'Repetir examen' : 'Dar el examen'}</button>
        </div>
      ) : (
        <>
          <p>Se abre al estudiar el 60% de {NIVELES[n - 2].nombre}, o si apruebas su examen.</p>
          {abierto(a, n - 1) && <button type="button" className={s.principal} onClick={() => onExamen(n - 1)}>Dar el examen del nivel {n - 1}</button>}
        </>
      )}
      <ul className={s.listaComandos}>
        {delNivel(n).map((c) => {
          const caja = a.fichas[c.id]?.caja ?? 0
          return (
            <li key={c.id}>
              <span className={s.fuerza} aria-label={`Dominio ${Math.min(caja, 3)} de 3`}>{[1, 2, 3].map((k) => <i key={k} className={caja >= k ? s.on : ''} />)}</span>
              <span><code>{c.cmd}</code>{c.sirve}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Biblioteca({ a }: { a: Avance }) {
  const [q, setQ] = useState('')
  const [abierta, setAbierta] = useState<string | null>(null)
  const plano = (t: string) => normalizar(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const palabras = plano(q).split(' ').filter(Boolean)
  const lista = COMANDOS.filter((c) => {
    const t = plano(`${c.cmd} ${c.sirve} ${c.cuando} ${c.pide} ${c.correcta} ${c.porque} ${EQUIPOS[c.equipo].nombre} ${c.equipo === 'olt' || c.equipo === 'zte' ? 'fibra optica' : ''}`)
    return palabras.every((p) => t.includes(p))
  })
  return (
    <section className={s.bloque}>
      <h2>Todos los comandos</h2>
      <label className={s.buscar}>
        Busca por comando, equipo o problema
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="fibra, puerto, correo..." autoCapitalize="off" spellCheck={false} />
      </label>
      {!lista.length && <p className={s.vacio}>Nada coincide con "{q}". Prueba con una sola palabra.</p>}
      <ul className={s.biblioteca}>
        {lista.map((c) => (
          <li key={c.id}>
            <button type="button" aria-expanded={abierta === c.id} onClick={() => setAbierta(abierta === c.id ? null : c.id)}>
              <span><code>{c.cmd}</code>{c.sirve}</span>
              {a.fichas[c.id] ? <em>Estudiado</em> : <Riesgo c={c} />}
            </button>
            {abierta === c.id && (
              <div className={s.ficha}>
                <FichaComando c={c} />
                <p className={s.porqueBien}><b>{c.pregunta}</b> {c.correcta}. {c.porque}</p>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
