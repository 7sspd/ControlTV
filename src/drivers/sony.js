/**
 * Sony Bravia IRCC driver. SOAP POST.
 * Pre-Shared Key must be configured on the TV: Settings > Network > Remote start > Pre-Shared Key
 */

const KEYS = {
    power: 'AAAAAQAAAAEAAAAVAw==', input: 'AAAAAQAAAAEAAAAlAw==',
    up: 'AAAAAQAAAAEAAAB0Aw==', down: 'AAAAAQAAAAEAAAB1Aw==',
    left: 'AAAAAQAAAAEAAAA0Aw==', right: 'AAAAAQAAAAEAAAAzAw==',
    ok: 'AAAAAQAAAAEAAABlAw==', back: 'AAAAAgAAAJcAAAAjAw==',
    home: 'AAAAAQAAAAEAAABgAw==', menu: 'AAAAAgAAAJcAAAAqAw==',
    vol_up: 'AAAAAQAAAAEAAAASAw==', vol_down: 'AAAAAQAAAAEAAAATAw==',
    mute: 'AAAAAQAAAAEAAAAUAw==',
    ch_up: 'AAAAAQAAAAEAAAAQAw==', ch_down: 'AAAAAQAAAAEAAAARAw==',
    '0': 'AAAAAQAAAAEAAAAJAw==', '1': 'AAAAAQAAAAEAAAAAAw==',
    '2': 'AAAAAQAAAAEAAAABAw==', '3': 'AAAAAQAAAAEAAAACAw==',
    '4': 'AAAAAQAAAAEAAAADAw==', '5': 'AAAAAQAAAAEAAAAEAw==',
    '6': 'AAAAAQAAAAEAAAAFAw==', '7': 'AAAAAQAAAAEAAAAGAw==',
    '8': 'AAAAAQAAAAEAAAAHAw==', '9': 'AAAAAQAAAAEAAAAIAw==',
    info: 'AAAAAQAAAAEAAAA6Aw==', guide: 'AAAAAgAAAKQAAABbAw==',
    play_pause: 'AAAAAgAAAJcAAAA9Aw==', stop: 'AAAAAgAAAJcAAAA4Aw==',
    rewind: 'AAAAAgAAAJcAAAA7Aw==', forward: 'AAAAAgAAAJcAAAA8Aw=='
};

async function sendKey(device, action, deviceManager) {
    const code = KEYS[action];
    if (!code) throw new Error(`Accion no soportada: ${action}`);

    const xml = `<?xml version="1.0"?>
<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">
<s:Body><u:X_SendIRCC xmlns:u="urn:schemas-sony-com:service:IRCC:1"><IRCCCode>${code}</IRCCCode></u:X_SendIRCC></s:Body>
</s:Envelope>`;

    const psk = device.metadata.psk || device.metadata.token || '0000';
    const res = await fetch(`http://${device.ip}/sony/IRCC`, {
        method: 'POST',
        headers: {
            'Content-Type': 'text/xml; charset=UTF-8',
            'SOAPACTION': '"urn:schemas-sony-com:service:IRCC:1#X_SendIRCC"',
            'X-Auth-PSK': psk
        },
        body: xml
    });
    if (!res.ok) throw new Error(`Sony respondio HTTP ${res.status}`);
    deviceManager.update(device.id, { online: true });
}

module.exports = { sendKey };
