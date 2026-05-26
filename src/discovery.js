/**
 * mDNS discovery using bonjour-service.
 * Watches multiple service types and feeds the DeviceManager.
 */

const SERVICES = [
    { type: 'androidtvremote2', brand: 'androidtv' },
    { type: 'androidtvremote',  brand: 'androidtv' },
    { type: 'googlecast',       brand: 'cast' },
    { type: 'airplay',          brand: 'airplay' },
    { type: 'samsungmsf',       brand: 'samsung' }
];

class Discovery {
    constructor(bonjour, deviceManager) {
        this.bonjour = bonjour;
        this.dm = deviceManager;
        this.browsers = [];
    }

    start() {
        const services = SERVICES.map(s => s.type).join(', ');
        console.log(`[discovery] mDNS escuchando: ${services}`);

        for (const { type, brand } of SERVICES) {
            const browser = this.bonjour.find({ type });
            browser.on('up', svc => this.handleUp(svc, type, brand));
            browser.on('down', svc => this.handleDown(svc));
            this.browsers.push(browser);
        }
    }

    handleUp(svc, type, brand) {
        const ip = pickIPv4(svc);
        if (!ip) return;

        const name = humanName(svc) || ip;
        const port = svc.port;
        const metadata = svc.txt || {};

        this.dm.upsertDiscovered({
            name,
            ip,
            port,
            brand,
            service: type,
            metadata
        });
    }

    handleDown(svc) {
        const ip = pickIPv4(svc);
        if (!ip) return;
        // Mark offline, but keep entry so user can still try to control (TVs may stop broadcasting when off)
        for (const d of this.dm.devices.values()) {
            if (d.ip === ip) {
                d.online = false;
                this.dm.save();
                break;
            }
        }
    }

    refresh() {
        // Force re-discovery: stop and restart browsers
        this.stop();
        this.start();
    }

    stop() {
        for (const b of this.browsers) {
            try { b.stop(); } catch {}
        }
        this.browsers = [];
    }
}

function pickIPv4(svc) {
    const addrs = svc.addresses || [];
    return addrs.find(a => /^\d+\.\d+\.\d+\.\d+$/.test(a)) || null;
}

function humanName(svc) {
    // Prefer fqdn-ish friendly name if present
    if (svc.name) return svc.name;
    if (svc.host) return svc.host.replace(/\.local\.?$/i, '');
    return null;
}

module.exports = Discovery;
