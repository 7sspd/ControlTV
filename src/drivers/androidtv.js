/**
 * Android TV / Google TV driver using androidtv-remote v2.
 * The pairing flow:
 *   1. POST /api/devices/:id/pair  -> server calls AndroidRemote.start()
 *   2. TV displays a 6-digit PIN
 *   3. POST /api/devices/:id/pin {pin}  -> server calls sendCode(pin)
 *   4. Cert is generated and stored in device.metadata.cert
 *
 * After pairing, sendKey reuses the cert and only opens a fresh connection if needed.
 */

const { AndroidRemote, RemoteKeyCode, RemoteDirection } = require('androidtv-remote');

// Map our generic action names to Android KEYCODE_* values
const KEYS = {
    power:        RemoteKeyCode.KEYCODE_POWER,
    input:        RemoteKeyCode.KEYCODE_TV_INPUT,
    settings:     RemoteKeyCode.KEYCODE_SETTINGS,

    up:           RemoteKeyCode.KEYCODE_DPAD_UP,
    down:         RemoteKeyCode.KEYCODE_DPAD_DOWN,
    left:         RemoteKeyCode.KEYCODE_DPAD_LEFT,
    right:        RemoteKeyCode.KEYCODE_DPAD_RIGHT,
    ok:           RemoteKeyCode.KEYCODE_DPAD_CENTER,

    back:         RemoteKeyCode.KEYCODE_BACK,
    home:         RemoteKeyCode.KEYCODE_HOME,
    menu:         RemoteKeyCode.KEYCODE_MENU,

    vol_up:       RemoteKeyCode.KEYCODE_VOLUME_UP,
    vol_down:     RemoteKeyCode.KEYCODE_VOLUME_DOWN,
    mute:         RemoteKeyCode.KEYCODE_VOLUME_MUTE,
    ch_up:        RemoteKeyCode.KEYCODE_CHANNEL_UP,
    ch_down:      RemoteKeyCode.KEYCODE_CHANNEL_DOWN,

    '0':          RemoteKeyCode.KEYCODE_0,
    '1':          RemoteKeyCode.KEYCODE_1,
    '2':          RemoteKeyCode.KEYCODE_2,
    '3':          RemoteKeyCode.KEYCODE_3,
    '4':          RemoteKeyCode.KEYCODE_4,
    '5':          RemoteKeyCode.KEYCODE_5,
    '6':          RemoteKeyCode.KEYCODE_6,
    '7':          RemoteKeyCode.KEYCODE_7,
    '8':          RemoteKeyCode.KEYCODE_8,
    '9':          RemoteKeyCode.KEYCODE_9,

    guide:        RemoteKeyCode.KEYCODE_GUIDE,
    info:         RemoteKeyCode.KEYCODE_INFO,

    rewind:       RemoteKeyCode.KEYCODE_MEDIA_REWIND,
    play_pause:   RemoteKeyCode.KEYCODE_MEDIA_PLAY_PAUSE,
    stop:         RemoteKeyCode.KEYCODE_MEDIA_STOP,
    forward:      RemoteKeyCode.KEYCODE_MEDIA_FAST_FORWARD,

    red:          RemoteKeyCode.KEYCODE_PROG_RED,
    green:        RemoteKeyCode.KEYCODE_PROG_GREEN,
    yellow:       RemoteKeyCode.KEYCODE_PROG_YELLOW,
    blue:         RemoteKeyCode.KEYCODE_PROG_BLUE
};

// App deep links
const APP_LINKS = {
    netflix: 'https://www.netflix.com/title.netflix.com',
    youtube: 'https://www.youtube.com',
    prime:   'https://app.primevideo.com',
    disney:  'https://www.disneyplus.com'
};

// Active connection cache: id -> { remote, pendingPin: { resolve, reject } }
const connections = new Map();

function buildRemote(device) {
    const options = {
        pairing_port: 6467,
        remote_port:  6466,
        name:         'controltv-helper',
        cert:         device.metadata.cert || {}
    };
    return new AndroidRemote(device.ip, options);
}

async function ensureConnected(device, deviceManager) {
    let entry = connections.get(device.id);
    if (entry && entry.ready) return entry.remote;

    if (!device.metadata.cert || !device.metadata.cert.cert) {
        const err = new Error('TV no emparejada. Inicia el emparejamiento primero.');
        err.code = 'NEEDS_PAIRING';
        throw err;
    }

    const remote = buildRemote(device);
    entry = { remote, ready: false };
    connections.set(device.id, entry);

    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            reject(new Error('Timeout conectando a la TV'));
        }, 8000);

        remote.on('ready', () => {
            clearTimeout(timeout);
            entry.ready = true;
            console.log(`[androidtv] ${device.ip} ready`);
            deviceManager.update(device.id, { online: true });
            resolve(remote);
        });

        remote.on('error', (err) => {
            clearTimeout(timeout);
            console.error(`[androidtv] ${device.ip} error:`, err.message || err);
            connections.delete(device.id);
            reject(new Error('Error de conexion: ' + (err.message || err)));
        });

        remote.on('close', () => {
            connections.delete(device.id);
        });

        remote.on('powered', (powered) => {
            deviceManager.update(device.id, { online: !!powered });
        });

        remote.on('unpaired', () => {
            console.warn(`[androidtv] ${device.ip} unpaired - need re-pairing`);
            deviceManager.update(device.id, {
                paired: false,
                metadata: { ...device.metadata, cert: null }
            });
            connections.delete(device.id);
        });

        try {
            remote.start();
        } catch (e) {
            clearTimeout(timeout);
            reject(e);
        }
    });
}

async function sendKey(device, action, deviceManager) {
    const keyCode = KEYS[action];
    if (keyCode === undefined) {
        if (APP_LINKS[action]) {
            const remote = await ensureConnected(device, deviceManager);
            remote.sendAppLink(APP_LINKS[action]);
            return;
        }
        throw new Error(`Accion no soportada: ${action}`);
    }
    const remote = await ensureConnected(device, deviceManager);
    remote.sendKey(keyCode, RemoteDirection.SHORT);
}

async function startPairing(device, deviceManager) {
    // If already pairing, return existing
    let entry = connections.get(device.id);
    if (entry && entry.pairing) return;

    console.log(`[androidtv] Start Remote Connect`);
    console.log(`${device.ip} Remote secureConnect`);

    const remote = buildRemote(device);
    entry = { remote, pairing: true, ready: false };
    connections.set(device.id, entry);

    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            reject(new Error('Timeout esperando PIN'));
        }, 60000);

        remote.on('secret', () => {
            clearTimeout(timeout);
            entry.awaitingPin = true;
            entry.pinPromise = new Promise((resolvePin, rejectPin) => {
                entry.pinResolve = resolvePin;
                entry.pinReject = rejectPin;
            });
            console.log(`[androidtv] ${device.ip}: TV mostrando PIN, esperando codigo`);
            resolve(); // start phase done; wait for PIN
        });

        remote.on('error', (err) => {
            clearTimeout(timeout);
            console.error('[androidtv pair]', err.message || err);
            reject(err);
        });

        try {
            remote.start();
        } catch (e) {
            clearTimeout(timeout);
            reject(e);
        }
    });
}

async function sendPin(device, pin, deviceManager) {
    const entry = connections.get(device.id);
    if (!entry || !entry.awaitingPin) {
        throw new Error('No hay emparejamiento en curso. Llama primero a /pair');
    }
    const remote = entry.remote;

    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            reject(new Error('Timeout completando emparejamiento'));
        }, 15000);

        remote.on('ready', () => {
            clearTimeout(timeout);
            const certs = remote.getCertificate();
            deviceManager.update(device.id, {
                paired: true,
                metadata: { ...device.metadata, cert: certs }
            });
            entry.ready = true;
            entry.pairing = false;
            entry.awaitingPin = false;
            console.log(`[androidtv] ${device.ip} emparejado correctamente`);
            resolve();
        });

        remote.on('error', (err) => {
            clearTimeout(timeout);
            connections.delete(device.id);
            reject(new Error('PIN incorrecto o error: ' + (err.message || err)));
        });

        try {
            remote.sendCode(pin);
        } catch (e) {
            clearTimeout(timeout);
            reject(e);
        }
    });
}

module.exports = { sendKey, startPairing, sendPin };
