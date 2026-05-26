/**
 * Samsung Tizen driver. WebSocket WSS to port 8002.
 * Token is requested on first connection - the TV shows a popup asking the user to allow.
 */

const WebSocket = require('ws');

const KEYS = {
    power: 'KEY_POWER', input: 'KEY_SOURCE', settings: 'KEY_MENU',
    up: 'KEY_UP', down: 'KEY_DOWN', left: 'KEY_LEFT', right: 'KEY_RIGHT',
    ok: 'KEY_ENTER', back: 'KEY_RETURN', home: 'KEY_HOME', menu: 'KEY_MENU',
    vol_up: 'KEY_VOLUP', vol_down: 'KEY_VOLDOWN', mute: 'KEY_MUTE',
    ch_up: 'KEY_CHUP', ch_down: 'KEY_CHDOWN',
    '0': 'KEY_0', '1': 'KEY_1', '2': 'KEY_2', '3': 'KEY_3', '4': 'KEY_4',
    '5': 'KEY_5', '6': 'KEY_6', '7': 'KEY_7', '8': 'KEY_8', '9': 'KEY_9',
    guide: 'KEY_GUIDE', info: 'KEY_INFO',
    rewind: 'KEY_REWIND', play_pause: 'KEY_PLAY', stop: 'KEY_STOP', forward: 'KEY_FF',
    red: 'KEY_RED', green: 'KEY_GREEN', yellow: 'KEY_YELLOW', blue: 'KEY_CYAN'
};

const APP_KEYS = {
    netflix: 'KEY_NETFLIX',
    youtube: 'KEY_YOUTUBE',
    prime:   'KEY_AMAZON',
    disney:  'KEY_DISNEY'
};

const connections = new Map(); // id -> ws

async function ensureConnected(device, deviceManager) {
    const existing = connections.get(device.id);
    if (existing && existing.readyState === WebSocket.OPEN) return existing;

    return new Promise((resolve, reject) => {
        const appName = Buffer.from('Control TV').toString('base64');
        const token = device.metadata.token ? `&token=${device.metadata.token}` : '';
        const url = `wss://${device.ip}:8002/api/v2/channels/samsung.remote.control?name=${appName}${token}`;

        const ws = new WebSocket(url, { rejectUnauthorized: false });
        const timer = setTimeout(() => {
            ws.close();
            reject(new Error('Timeout - autoriza la conexion en la TV'));
        }, 10000);

        ws.on('open', () => {
            clearTimeout(timer);
            connections.set(device.id, ws);
            deviceManager.update(device.id, { online: true });
            resolve(ws);
        });

        ws.on('message', (raw) => {
            try {
                const data = JSON.parse(raw.toString());
                if (data.data && data.data.token) {
                    deviceManager.update(device.id, {
                        paired: true,
                        metadata: { ...device.metadata, token: data.data.token }
                    });
                    console.log(`[samsung] ${device.ip} token guardado`);
                }
            } catch {}
        });

        ws.on('error', (err) => {
            clearTimeout(timer);
            reject(new Error('Error WebSocket: ' + err.message));
        });

        ws.on('close', () => {
            connections.delete(device.id);
            deviceManager.update(device.id, { online: false });
        });
    });
}

async function sendKey(device, action, deviceManager) {
    const key = KEYS[action] || APP_KEYS[action];
    if (!key) throw new Error(`Accion no soportada: ${action}`);

    const ws = await ensureConnected(device, deviceManager);
    const cmd = {
        method: 'ms.remote.control',
        params: {
            Cmd: 'Click',
            DataOfCmd: key,
            Option: 'false',
            TypeOfRemote: 'SendRemoteKey'
        }
    };
    ws.send(JSON.stringify(cmd));
}

module.exports = { sendKey };
