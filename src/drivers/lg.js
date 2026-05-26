/**
 * LG webOS driver. WebSocket WS to port 3000.
 * On first pairing the TV shows a confirmation prompt.
 */

const WebSocket = require('ws');

const COMMANDS = {
    power:      { uri: 'ssap://system/turnOff' },
    input:      { uri: 'ssap://tv/switchInput' },
    settings:   { uri: 'ssap://com.webos.applicationManager/launch', payload: { id: 'com.palm.app.settings' } },
    vol_up:     { uri: 'ssap://audio/volumeUp' },
    vol_down:   { uri: 'ssap://audio/volumeDown' },
    mute:       { uri: 'ssap://audio/setMute', payload: { mute: true } },
    ch_up:      { uri: 'ssap://tv/channelUp' },
    ch_down:    { uri: 'ssap://tv/channelDown' },
    rewind:     { uri: 'ssap://media.controls/rewind' },
    play_pause: { uri: 'ssap://media.controls/play' },
    stop:       { uri: 'ssap://media.controls/stop' },
    forward:    { uri: 'ssap://media.controls/fastForward' },
    netflix:    { uri: 'ssap://com.webos.applicationManager/launch', payload: { id: 'netflix' } },
    youtube:    { uri: 'ssap://com.webos.applicationManager/launch', payload: { id: 'youtube.leanback.v4' } },
    prime:      { uri: 'ssap://com.webos.applicationManager/launch', payload: { id: 'amazon' } },
    disney:     { uri: 'ssap://com.webos.applicationManager/launch', payload: { id: 'com.disney.disneyplus-prod' } }
};

// Buttons that need the input pointer socket
const BUTTONS = {
    up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT',
    ok: 'ENTER', back: 'BACK', home: 'HOME', menu: 'MENU',
    '0': '0', '1': '1', '2': '2', '3': '3', '4': '4',
    '5': '5', '6': '6', '7': '7', '8': '8', '9': '9',
    guide: 'GUIDE', info: 'INFO',
    red: 'RED', green: 'GREEN', yellow: 'YELLOW', blue: 'BLUE'
};

const connections = new Map(); // id -> { ws, inputWs }

async function ensureConnected(device, deviceManager) {
    const existing = connections.get(device.id);
    if (existing && existing.ws.readyState === WebSocket.OPEN) return existing;

    return new Promise((resolve, reject) => {
        const ws = new WebSocket(`ws://${device.ip}:3000`);
        const timer = setTimeout(() => {
            ws.close();
            reject(new Error('Timeout - acepta el emparejamiento en la TV'));
        }, 15000);

        const entry = { ws, inputWs: null };

        ws.on('open', () => {
            ws.send(JSON.stringify({
                type: 'register',
                id: 'register_0',
                payload: {
                    forcePairing: false,
                    pairingType: 'PROMPT',
                    'client-key': device.metadata.token || undefined,
                    manifest: {
                        manifestVersion: 1,
                        appVersion: '1.0',
                        permissions: [
                            'CONTROL_AUDIO', 'CONTROL_INPUT_MEDIA_PLAYBACK',
                            'CONTROL_INPUT_TV', 'CONTROL_POWER', 'LAUNCH',
                            'CONTROL_INPUT_TEXT', 'CONTROL_MOUSE_AND_KEYBOARD'
                        ]
                    }
                }
            }));
        });

        ws.on('message', (raw) => {
            try {
                const msg = JSON.parse(raw.toString());
                if (msg.type === 'registered' && msg.payload['client-key']) {
                    deviceManager.update(device.id, {
                        paired: true,
                        online: true,
                        metadata: { ...device.metadata, token: msg.payload['client-key'] }
                    });
                    console.log(`[lg] ${device.ip} emparejado`);
                    // Open input socket for D-pad / number buttons
                    ws.send(JSON.stringify({
                        id: 'getPointer_' + Date.now(),
                        type: 'request',
                        uri: 'ssap://com.webos.service.networkinput/getPointerInputSocket'
                    }));
                } else if (msg.payload && msg.payload.socketPath) {
                    const inputWs = new WebSocket(msg.payload.socketPath);
                    inputWs.on('open', () => {
                        entry.inputWs = inputWs;
                        connections.set(device.id, entry);
                        clearTimeout(timer);
                        resolve(entry);
                    });
                    inputWs.on('error', () => {});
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
    const conn = await ensureConnected(device, deviceManager);

    if (BUTTONS[action]) {
        if (!conn.inputWs || conn.inputWs.readyState !== WebSocket.OPEN) {
            throw new Error('Canal de botones no disponible');
        }
        conn.inputWs.send(`type:button\nname:${BUTTONS[action]}\n\n`);
        return;
    }

    const cmd = COMMANDS[action];
    if (!cmd) throw new Error(`Accion no soportada: ${action}`);

    conn.ws.send(JSON.stringify({
        id: 'cmd_' + Date.now(),
        type: 'request',
        uri: cmd.uri,
        payload: cmd.payload || {}
    }));
}

module.exports = { sendKey };
