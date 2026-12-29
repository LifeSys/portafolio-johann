'use client'

// Un caso completo: investigar con la terminal, marcar evidencia, decidir, avisar y arreglar.

import { useEffect, useMemo, useRef, useState } from 'react'
import { EQUIPOS, leerSalida, type IdEquipo, type Linea } from './datos/comandos'
import type { Caso } from './datos/casos'
import { coincide, esPeligroso, normalizar, pistaDeError, sonar } from './motor'
import { Consola, Opciones, Salida } from './piezas'
import { NOMBRE_NODO, TODOS, type Estado, type Etiqueta, type Nodo } from './Ciudad'
import s from './academia.module.css'

type Entrada = { equipo: IdEquipo; cmd: string; prompt?: string; lineas?: Linea[]; aviso?: string; grave?: boolean; consulta?: number }
type Fase = 'investigar' | 'diagnostico' | 'accion' | 'mensaje' | 'arreglo' | 'fin'

// Prompt que muestran los equipos Cisco al ir entrando en configuración.
function promptArreglo(equipo: IdEquipo, hechos: string[]) {
  const base = EQUIPOS[equipo].prompt
  if (equipo !== 'sw1' && equipo !== 'r1') return base
  const n = base.slice(0, -1)
  if (hechos.includes('end') || !hechos.length) return base
  return hechos.some((h) => h.startsWith('interface')) ? `${n}(config-if)#` : `${n}(config)#`
}

export default function Investigacion({ caso, onCiudad, onFin }: {
  caso: Caso
  onCiudad: (estados: Partial<Record<Nodo, Estado>>, etiquetas: Partial<Record<Nodo, Etiqueta>>, foco: Nodo | null) => void
  onFin: (estrellas: number, xp: number) => void
}) {
  const consultas = useMemo(() => caso.consultas.map((q) => ({ ...q, lineas: leerSalida(q.salida) })), [caso])
  const equipos = useMemo(() => [...new Set(consultas.map((q) => q.equipo))], [consultas])
  const totalClaves = consultas.filter((q) => q.lineas.some((l) => l.clave)).length

  const [equipo, setEquipo] = useState<IdEquipo>(equipos[0])
  const [log, setLog] = useState<Entrada[]>([])
  const [evidencia, setEvidencia] = useState<number[]>([])
  const [reveladas, setReveladas] = useState<number[]>([])
  const [ayuda, setAyuda] = useState(false)
  const [minutos, setMinutos] = useState(0)
  const [fase, setFase] = useState<Fase>('investigar')
  const [quitas, setQuitas] = useState<{ que: string; puntos: number }[]>([])
  const [apagon, setApagon] = useState(false)
  const [paso, setPaso] = useState(0)
  const [errorPaso, setErrorPaso] = useState('')
  const [elegido, setElegido] = useState<boolean | null>(null)
  const pie = useRef<HTMLDivElement>(null)
  const relojApagon = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pagado = useRef(false)

  const quitar = (que: string, puntos: number) => setQuitas((q) => [...q, { que, puntos }])
  const puntaje = Math.max(0, 100 - quitas.reduce((a, q) => a + q.puntos, 0))
  const estrellas = puntaje >= 85 ? 3 : puntaje >= 60 ? 2 : 1

  useEffect(() => {
    let est: Partial<Record<Nodo, Estado>> = {}
    const eti: Partial<Record<Nodo, Etiqueta>> = {}
    if (apagon) for (const n of TODOS) est[n] = 'caido'
    else if (fase !== 'fin') {
      est = { ...caso.zona }
      // Al decidir bien en un caso SOC, la zona queda aislada (azul) mientras se cierra.
      if (caso.area === 'SOC' && (fase === 'mensaje' || fase === 'arreglo') && caso.id !== 'escaner')
        for (const n of Object.keys(est) as Nodo[]) est[n] = 'aislado'
    }
    for (const n of Object.keys(est) as Nodo[])
      if (!apagon) eti[n] = { titulo: NOMBRE_NODO[n], detalle: { ok: 'Bien', lento: 'Lento', caido: 'Sin servicio', ataque: 'Alerta de seguridad', aislado: 'Aislado' }[est[n]!], tono: est[n] === 'lento' ? 'alerta' : est[n] === 'aislado' ? 'normal' : 'grave' }
    onCiudad(est, eti, null)
  }, [apagon, fase, caso]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => clearTimeout(relojApagon.current), [])
  useEffect(() => {
    pie.current?.scrollIntoView({ block: 'nearest' })
  }, [log.length, fase, paso])

  useEffect(() => {
    if (fase !== 'fin' || pagado.current) return
    pagado.current = true
    sonar('victoria')
    onFin(estrellas, 40 + puntaje)
  }, [fase]) // eslint-disable-line react-hooks/exhaustive-deps

  const danar = (texto: string) => {
    sonar('caida')
    quitar(`Orden peligrosa: ${texto}`, 25)
    setApagon(true)
    clearTimeout(relojApagon.current)
    relojApagon.current = setTimeout(() => setApagon(false), 3500)
  }

  const anotar = (e: Entrada) => setLog((l) => [...l, e])

  const enviar = (texto: string) => {
    const t = texto.trim()
    if (t === '?' || normalizar(t) === 'help') {
      setAyuda(true)
      anotar({ equipo, cmd: t, aviso: 'Abrí la lista de preguntas útiles, debajo de la terminal.' })
      return true
    }
    const k = consultas.findIndex((q) => q.equipo === equipo && coincide(t, q.cmd, equipo))
    if (k >= 0) {
      if (!log.some((e) => e.consulta === k)) setMinutos((m) => m + 1)
      sonar('toque')
      anotar({ equipo, cmd: t, lineas: consultas[k].lineas, consulta: k })
      return true
    }
    setMinutos((m) => m + 1)
    if (esPeligroso(t)) {
      danar(t)
      anotar({ equipo, cmd: t, grave: true, aviso: 'Cortaste el servicio sin diagnóstico ni autorización. Un compañero lo revirtió. Pierdes 25 puntos.' })
      return true
    }
    const otro = consultas.find((q) => q.equipo !== equipo && coincide(t, q.cmd, q.equipo))
    sonar('mal')
    anotar({
      equipo, cmd: t,
      aviso: otro ? `Ese comando no es de este equipo. Prueba en: ${EQUIPOS[otro.equipo].nombre}.` : 'No reconocido, o no aporta a este caso. Revisa la escritura o abre las preguntas útiles.',
    })
    return true
  }

  const marcar = (e: Entrada, i: number) => {
    if (fase !== 'investigar' || e.consulta === undefined) return
    if (e.lineas![i].clave && !evidencia.includes(e.consulta)) {
      setEvidencia((v) => [...v, e.consulta!])
      sonar('bien')
    }
  }

  const empezarDecision = () => {
    const faltan = totalClaves - evidencia.length
    if (faltan > 0) quitar(`${faltan} ${faltan === 1 ? 'evidencia' : 'evidencias'} sin marcar`, faltan * 7)
    if (minutos > caso.sla) quitar('Te pasaste del plazo', 15)
    setFase('diagnostico')
  }

  const elegir = (bien: boolean, texto: string) => {
    setElegido(bien)
    sonar(bien ? 'bien' : 'mal')
    if (!bien) quitar(`${fase === 'diagnostico' ? 'Diagnóstico' : fase === 'accion' ? 'Acción' : 'Aviso'} equivocado: "${texto}"`, fase === 'mensaje' ? 10 : 20)
  }
  const siguiente = () => {
    setElegido(null)
    setFase(fase === 'diagnostico' ? 'accion' : fase === 'accion' ? 'mensaje' : fase === 'mensaje' && caso.arreglo ? 'arreglo' : 'fin')
  }

  const enviarArreglo = (t: string) => {
    const a = caso.arreglo!
    if (coincide(t, a.pasos[paso], a.equipo)) {
      sonar('bien')
      setErrorPaso('')
      if (paso + 1 === a.pasos.length) setFase('fin')
      else setPaso(paso + 1)
      return true
    }
    if (/^sw(itchport)? .*vlan \d+$/.test(normalizar(t)) && !normalizar(t).includes(' add ')) {
      danar(t)
      setErrorPaso('Sin "add" reemplazaste la lista: el edificio se quedó sin red. Un compañero lo revirtió.')
      return
    }
    sonar('mal')
    setErrorPaso(pistaDeError(t, a.pasos[paso]))
  }

  const preguntas = {
    diagnostico: { titulo: '¿Qué está pasando?', op: caso.diagnostico },
    accion: { titulo: '¿Qué haces ahora?', op: caso.accion },
    mensaje: { titulo: '¿Qué aviso envías?', op: caso.mensaje },
  }

  if (fase === 'fin')
    return (
      <section className={s.bloque}>
        <p className={s.estrellas} aria-label={`${estrellas} de 3 estrellas`}>{'★'.repeat(estrellas)}<span>{'★'.repeat(3 - estrellas)}</span></p>
        <h2>Caso cerrado</h2>
        <p className={s.idea}>{puntaje} de 100 puntos en {minutos} minutos simulados.</p>
        <h3>Lo que debes recordar</h3>
        <p>{caso.leccion}</p>
        {quitas.length > 0 && (
          <>
            <h3>Lo que te quitó puntos</h3>
            <ul className={s.quitas}>{quitas.map((q, i) => <li key={i}><b>-{q.puntos}</b> {q.que}</li>)}</ul>
          </>
        )}
        <h3>La ruta de la investigación</h3>
        <ol className={s.ruta}>
          {consultas.map((q) => (
            <li key={q.cmd}><code>{q.cmd}</code><span>{q.lineas.find((l) => l.clave)?.nota ?? 'Sirve para descartar o comparar.'}</span></li>
          ))}
        </ol>
      </section>
    )

  return (
    <section className={s.bloque}>
      <div className={s.meta}>
        <span className={s['chip_' + caso.prioridad]}>{caso.prioridad}</span>
        <span>{caso.area}</span>
        <span className={minutos > caso.sla ? s.pasado : ''}>{minutos} de {caso.sla} min</span>
        <span>Evidencia {evidencia.length}/{totalClaves}</span>
      </div>
      <h2>{caso.titulo}</h2>
      <p className={s.aviso}>{caso.aviso}</p>

      {fase === 'investigar' && (
        <>
          <div className={s.pestanas} role="group" aria-label="Equipos disponibles">
            {equipos.map((e) => (
              <button key={e} type="button" aria-pressed={equipo === e} onClick={() => setEquipo(e)}>{EQUIPOS[e].nombre}</button>
            ))}
          </div>
          <div className={`${s.pantalla} ${s.terminal}`}>
            {log.length === 0 && <p className={s.vacio}>Escribe un comando para investigar. Toca las líneas que te parezcan evidencia.</p>}
            {log.map((e, k) => (
              <div key={k}>
                <p className={s.eco}><span>{EQUIPOS[e.equipo].prompt}</span> {e.cmd}</p>
                {e.lineas && (
                  <Salida
                    lineas={e.lineas}
                    onLinea={(i) => marcar(e, i)}
                    marcadas={evidencia.includes(e.consulta!) ? [e.lineas.findIndex((l) => l.clave)] : []}
                  />
                )}
                {e.aviso && <p className={e.grave ? s.porqueMal : s.nota}>{e.aviso}</p>}
              </div>
            ))}
            <div ref={pie} />
          </div>
          <Consola equipo={equipo} onEnviar={enviar} historial={log.map((e) => e.cmd)} />
          <div className={s.acciones}>
            <button type="button" className={s.principal} disabled={!log.some((e) => e.lineas)} onClick={empezarDecision}>Ya sé qué pasa</button>
            <button type="button" className={s.secundario} aria-expanded={ayuda} onClick={() => setAyuda(!ayuda)}>Preguntas útiles</button>
          </div>
          {ayuda && (
            <ul className={s.preguntas}>
              {consultas.map((q, k) => (
                <li key={k}>
                  <p>{q.quiero} <em>{EQUIPOS[q.equipo].nombre}</em></p>
                  {reveladas.includes(k) ? (
                    <code>{q.cmd}</code>
                  ) : (
                    <button type="button" onClick={() => { setReveladas([...reveladas, k]); quitar('Comando revelado', 3) }}>Ver comando (-3)</button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {(fase === 'diagnostico' || fase === 'accion' || fase === 'mensaje') && (
        <div key={fase} className={s.paso}>
          <h3>{preguntas[fase].titulo}</h3>
          <Opciones correcta={preguntas[fase].op[0]} malas={preguntas[fase].op.slice(1)} onElegir={elegir} />
          {elegido !== null && (
            <>
              <p className={elegido ? s.porqueBien : s.porqueMal} role="status">{elegido ? 'Buena decisión.' : 'La mejor opción es la marcada en verde.'}</p>
              <button type="button" className={s.principal} onClick={siguiente}>Continuar</button>
            </>
          )}
        </div>
      )}

      {fase === 'arreglo' && caso.arreglo && (
        <div className={s.paso}>
          <h3>Aplica el arreglo</h3>
          <p>{caso.arreglo.intro}</p>
          <p className={s.apoyo}>Paso {paso + 1} de {caso.arreglo.pasos.length}</p>
          <div className={s.pantalla}>
            {caso.arreglo.pasos.slice(0, paso).map((p, k) => (
              <p key={k} className={s.eco}><span>{promptArreglo(caso.arreglo!.equipo, caso.arreglo!.pasos.slice(0, k))}</span> {p}</p>
            ))}
          </div>
          <Consola key={paso} equipo={caso.arreglo.equipo} prompt={promptArreglo(caso.arreglo.equipo, caso.arreglo.pasos.slice(0, paso))} onEnviar={enviarArreglo} />
          <p className={s.error} role="status">{errorPaso}</p>
          <button type="button" className={s.secundario} onClick={() => { quitar('Paso revelado', 3); setErrorPaso(`Escribe: ${caso.arreglo!.pasos[paso]}`) }}>Ver este paso (-3)</button>
        </div>
      )}
      {fase !== 'investigar' && <div ref={pie} />}
    </section>
  )
}
