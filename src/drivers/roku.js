/**
 * Roku ECP driver. Plain HTTP POST to port 8060.
 */

const KEYS = {
    power: 'Power', input: 'InputHDMI1', settings: 'Info',
    up: 'Up', down: 'Down', left: 'Left', right: 'Right',
    ok: 'Select', back: 'Back', home: 'Home', menu: 'Info',
    vol_up: 'VolumeUp', vol_down: 'VolumeDown', mute: 'VolumeMute',
    ch_up: 'ChannelUp', ch_down: 'ChannelDown',
    '0': 'Lit_0', '1': 'Lit_1', '2': 'Lit_2', '3': 'Lit_3', '4': 'Lit_4',
    '5': 'Lit_5', '6': 'Lit_6', '7': 'Lit_7', '8': 'Lit_8', '9': 'Lit_9',
    guide: 'Info', info: 'Info',
    rewind: 'Rev', play_pause: 'Play', stop: 'Stop', forward: 'Fwd'
};

const APP_IDS = {
    netflix: '12',
    youtube: '837',
    prime:   '13',
    disney:  '291097'
};

async function sendKey(device, action, deviceManager) {
    const port = device.port || 8060;
    let url;

    if (APP_IDS[action]) {
        url = `http://${device.ip}:${port}/launch/${APP_IDS[action]}`;
    } else {
        const key = KEYS[action];
        if (!key) throw new Error(`Accion no soportada: ${action}`);
        url = `http://${device.ip}:${port}/keypress/${key}`;
    }

    const res = await fetch(url, { method: 'POST' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    deviceManager.update(device.id, { online: true });
}

module.exports = { sendKey };
