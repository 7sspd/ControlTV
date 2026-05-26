# ControlTV

Web app para controlar Smart TVs (Samsung, LG, Sony, Roku, Philips) por red local desde cualquier dispositivo: PC, móvil o tablet.

## Requisitos

- Tu Smart TV y el dispositivo desde el que la controlas deben estar **en la misma red WiFi**.
- Necesitas la **IP local** de cada TV (Ajustes → Red en la TV).

## Cómo usarla en tu móvil

Tienes que servir la página desde un equipo en tu red local (tu PC) para que el móvil pueda acceder a ella. Hay dos formas:

### Opción A — Node.js (recomendado, sin dependencias)

```bash
node server.js
```

O con npm:

```bash
npm start
```

Verás algo como:

```
  Local:    http://localhost:8080
  Red:      http://192.168.1.50:8080   (eth0)
```

Desde tu **móvil** (en la misma WiFi) abre la URL "Red" en el navegador, por ejemplo:
`http://192.168.1.50:8080`

Puedes cambiar el puerto:

```bash
node server.js 3000
# o
PORT=3000 npm start
```

### Opción B — Docker

```bash
docker compose up -d
```

Esto levanta nginx en el puerto 8080. Para acceder desde el móvil necesitas saber la IP de tu PC en la red:

**Linux/Mac:**
```bash
hostname -I              # Linux
ipconfig getifaddr en0   # Mac
```

**Windows (PowerShell):**
```powershell
ipconfig | findstr IPv4
```

Luego abre `http://TU_IP:8080` desde el móvil.

Para detenerlo:

```bash
docker compose down
```

## Importante: HTTP vs HTTPS

El servidor sirve la página por **HTTP** intencionadamente porque los TVs LG webOS usan WebSocket inseguro (`ws://`) y los navegadores **no permiten** mezclar HTTPS con `ws://`. Si servís por HTTPS, LG no funcionará.

Para Samsung, la primera vez que conectes, tu navegador te pedirá aceptar el certificado autofirmado de la TV. Visita `https://IP_DE_LA_TV:8002` una vez y acepta el certificado, después la app funcionará.

## Compatibilidad por marca

| Marca | Protocolo | Funciona desde navegador |
|-------|-----------|--------------------------|
| Samsung Tizen (2016+) | WebSocket WSS:8002 | Sí — pide aceptar en TV la 1ª vez |
| LG webOS | WebSocket WS:3000 | Sí — sirve por HTTP |
| Roku / TCL Roku | HTTP ECP:8060 | Sí — sin emparejamiento |
| Sony Bravia | IRCC SOAP:80 | Sí — configura Pre-Shared Key |
| Philips JointSpace | HTTP:1925 | Sí — modelos 2014+ |
| Android TV / Google TV | ADB | No — usa la app oficial |

## Cómo funciona

- **Vista 1 — Mis TVs:** lista de TVs guardadas. Botones para añadir, editar, eliminar. Pulsa una TV para abrir su control.
- **Vista 2 — Control remoto:** mando completo (power, D-pad, volumen, canal, numpad, multimedia, colores teletexto, apps Netflix/YouTube/Prime/Disney+).
- Los datos de tus TVs se guardan en **localStorage** del navegador en el que abres la app. Cada dispositivo tiene su propia lista (puedes añadir las mismas TVs en el móvil y en el PC).
- En PC funcionan los **atajos de teclado**: flechas, Enter (OK), Esc (Volver), espacio (Play), +/- (volumen), 0–9, M (mute), P (power), I (info), G (guía), H (home).

## Firewall

Si no puedes acceder desde el móvil, comprueba que el firewall del PC permite conexiones entrantes en el puerto 8080:

**Linux (ufw):**
```bash
sudo ufw allow 8080/tcp
```

**Windows:** Panel de control → Firewall de Windows → Reglas de entrada → Nueva regla → Puerto TCP 8080 → Permitir.

**Mac:** Preferencias → Seguridad → Firewall → Opciones → permitir conexiones entrantes para Node/Docker.

## Estructura del proyecto

```
ControlTV/
├── index.html         # UI (gestor de TVs + control remoto)
├── styles.css         # Estilos responsive
├── app.js             # Drivers de red + lógica
├── server.js          # Servidor Node.js sin dependencias
├── package.json
├── Dockerfile         # Imagen nginx con los archivos estáticos
├── docker-compose.yml
└── README.md
```
