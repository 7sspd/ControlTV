/**
 * Philips JointSpace driver. HTTP POST to port 1925 (2014+ models).
 */

const KEYS = {
    power: 'Standby', input: 'Source', settings: 'Options',
    up: 'CursorUp', down: 'CursorDown', left: 'CursorLeft', right: 'CursorRight',
    ok: 'Confirm', back: 'Back', home: 'Home',
    vol_up: 'VolumeUp', vol_down: 'VolumeDown', mute: 'Mute',
    ch_up: 'ChannelStepUp', ch_down: 'ChannelStepDown',
    '0': 'Digit0', '1': 'Digit1', '2': 'Digit2', '3': 'Digit3', '4': 'Digit4',
    '5': 'Digit5', '6': 'Digit6', '7': 'Digit7', '8': 'Digit8', '9': 'Digit9',
    info: 'Info', guide: 'Guide',
    play_pause: 'PlayPause', stop: 'Stop', rewind: 'Rewind', forward: 'FastForward',
    red: 'Red', green: 'Green', yellow: 'Yellow', blue: 'Blue'
};

async function sendKey(device, action, deviceManager) {
    const key = KEYS[action];
    if (!key) throw new Error(`Accion no soportada: ${action}`);

    const port = device.port || 1925;
    const res = await fetch(`http://${device.ip}:${port}/6/input/key`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key })
    });
    if (!res.ok) throw new Error(`Philips respondio HTTP ${res.status}`);
    deviceManager.update(device.id, { online: true });
}

module.exports = { sendKey };
