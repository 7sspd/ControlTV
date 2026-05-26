# ControlTV

Web app + servidor Node.js para controlar Smart TVs (Android TV/Google TV, Samsung, LG, Sony, Roku, Philips) por red local desde cualquier dispositivo: PC, móvil o tablet.

**Descubrimiento automático por mDNS** — no necesitas conocer las IPs de tus TVs, el servidor las encuentra solas.

## Arranque rápido

### Opción A — Node.js (recomendada)

```bash
npm install
npm start
```

Verás:

```
==================================================
  Control TV - helper iniciado
==================================================

  Local:    http://localhost:3000
  Movil:    http://192.168.1.50:3000   (en la misma Wi-Fi)

  Buscando TVs por mDNS...
  (se mostraran cuando respondan al multicast)

[discovery] mDNS escuchando: androidtvremote2, androidtvremote, googlecast, airplay, samsungmsf
[discovery] + KODAK Smart TV (192.168.1.81) [androidtvremote2,googlecast]
```

Desde tu **móvil** (misma WiFi) abre la URL "Movil" — ej. `http://192.168.1.50:3000`.

### Opción B — Docker (Linux)

```bash
docker compose up -d
```

> **Importante:** mDNS necesita `network_mode: host` (ya configurado en `docker-compose.yml`). Esto solo funciona en **Linux**. En Mac/Windows Docker no podrás auto-descubrir TVs por las limitaciones del bridge — usa la Opción A o añade las TVs manualmente.

Para detener:

```bash
docker compose down
```

## Cómo funciona

```
┌─────────────────┐         mDNS multicast          ┌──────────┐
│  helper Node.js │ ◄──────────────────────────────► │ Smart TVs│
│   (en tu PC)    │   API REST + WS + IRCC + ECP    │  en LAN  │
│   port 3000     │ ◄──────────────────────────────► └──────────┘
└────────┬────────┘
         │ HTTP /api/*
         ▼
┌─────────────────┐
│   Frontend web  │   ← lo abres desde el móvil o PC
│  (responsive)   │     en http://IP:3000
└─────────────────┘
```

El servidor:
1. Escucha mDNS para `androidtvremote2`, `androidtvremote`, `googlecast`, `airplay`, `samsungmsf`
2. Mantiene un registro de TVs (auto-descubiertas + manuales) persistido en `data/devices.json`
3. Expone una API REST para que el frontend envíe comandos
4. Habla con cada TV usando su protocolo nativo

El frontend es una SPA estática que consume `/api/devices` y envía comandos vía `POST /api/devices/{id}/key`.

## Compatibilidad por marca

| Marca | Protocolo | Pairing | Notas |
|-------|-----------|---------|-------|
| **Android TV / Google TV** | Android TV Remote v2 (TLS) | PIN 6 dígitos en TV | KODAK, TCL Google TV, Sony Google TV, Hisense Vidaa, Chromecast con Google TV |
| **Samsung Tizen** (2016+) | WebSocket WSS:8002 | Popup en TV | Token persistente |
| **LG webOS** | WebSocket WS:3000 | Prompt en TV | Token persistente |
| **Roku / TCL Roku** | HTTP ECP:8060 | — | Sin emparejamiento |
| **Sony Bravia** | IRCC SOAP | Pre-Shared Key | Configura PSK en Ajustes → Red |
| **Philips JointSpace** | HTTP:1925 | — | Modelos 2014+ |

## Endpoints API

| Método | Ruta | Descripción |
|--------|------|-------------|
| `GET` | `/api/health` | Healthcheck |
| `GET` | `/api/devices` | Lista de TVs (descubiertas + manuales) |
| `POST` | `/api/devices` | Añadir TV manualmente `{name, brand, ip}` |
| `DELETE` | `/api/devices/:id` | Eliminar |
| `POST` | `/api/devices/:id/key` | Enviar comando `{key: "power"}` |
| `POST` | `/api/devices/:id/pair` | Iniciar emparejamiento (Android TV) |
| `POST` | `/api/devices/:id/pin` | Confirmar PIN `{pin: "123456"}` |
| `POST` | `/api/discover/refresh` | Re-trigger mDNS |

Acciones (`key`) soportadas: `power, input, settings, up, down, left, right, ok, back, home, menu, vol_up, vol_down, mute, ch_up, ch_down, 0..9, guide, info, rewind, play_pause, stop, forward, red, green, yellow, blue, netflix, youtube, prime, disney`.

## Atajos de teclado (PC)

Flechas, Enter (OK), Esc (Volver), espacio (Play/Pausa), `+`/`-` (volumen), `0`-`9`, `M` (mute), `P` (power), `I` (info), `G` (guía), `H` (home), PageUp/Down (canal).

## Firewall

Si el móvil no puede acceder, abre el puerto:

- **Linux:** `sudo ufw allow 3000/tcp`
- **Windows:** Firewall de Windows → Reglas de entrada → Nueva regla → TCP 3000
- **Mac:** Preferencias → Seguridad → Firewall → permite Node

## Estructura

```
ControlTV/
├── index.js               # Backend (Express + mDNS + API)
├── package.json
├── src/
│   ├── discovery.js       # Bonjour mDNS browser
│   ├── deviceManager.js   # Registro de dispositivos
│   └── drivers/
│       ├── index.js       # Dispatcher
│       ├── androidtv.js   # Android TV Remote v2 (PIN pairing)
│       ├── samsung.js     # Tizen WSS
│       ├── lg.js          # webOS WS + input pointer
│       ├── roku.js        # ECP HTTP
│       ├── sony.js        # IRCC SOAP
│       └── philips.js     # JointSpace HTTP
├── public/
│   ├── index.html         # SPA: lista TVs + control
│   ├── styles.css
│   └── app.js             # Cliente que consume /api
├── data/                  # Persistencia (devices.json, certs)
├── Dockerfile
├── docker-compose.yml
└── README.md
```
