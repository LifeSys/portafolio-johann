import type { Metadata } from 'next'
import { Barlow_Condensed, JetBrains_Mono } from 'next/font/google'
import Juego from './Juego'
import s from './academia.module.css'

const titular = Barlow_Condensed({ subsets: ['latin'], weight: ['600', '700'], variable: '--f-titular', display: 'swap' })
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '600'], variable: '--f-mono', display: 'swap' })

export const metadata: Metadata = {
  title: 'Turno Noche | Aprende NOC y SOC jugando',
  description: 'Juego para aprender comandos de redes y seguridad, leer sus respuestas y saber cuándo actuar.',
  // Todavía no está enlazado desde el portafolio: se pide a los buscadores que no lo muestren.
  robots: { index: false, follow: false },
}

export default function Pagina() {
  return (
    <div className={`${s.raiz} ${titular.variable} ${mono.variable}`}>
      <Juego />
    </div>
  )
}
