/**
 * In-memory + JSON-file device registry.
 * Devices may come from mDNS discovery or manual entry.
 * One physical TV can broadcast multiple services - we merge by IP.
 */

const fs = require('fs');
const path = require('path');

class DeviceManager {
    constructor(filePath) {
        this.filePath = filePath;
        this.devices = new Map(); // id -> device
        this.load();
    }

    load() {
        try {
            const data = JSON.parse(fs.readFileSync(this.filePath, 'utf-8'));
            for (const d of data.devices || []) {
                d.discovered = false; // expired on restart, mDNS will re-add
                d.online = false;
                this.devices.set(d.id, d);
            }
        } catch {
            // file may not exist yet
        }
    }

    save() {
        const out = { devices: Array.from(this.devices.values()) };
        try {
            fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
            fs.writeFileSync(this.filePath, JSON.stringify(out, null, 2));
        } catch (e) {
            console.error('Error saving devices:', e.message);
        }
    }

    list() {
        return Array.from(this.devices.values()).map(d => ({
            id: d.id,
            name: d.name,
            brand: d.brand,
            ip: d.ip,
            port: d.port,
            services: d.services || [],
            paired: !!d.paired,
            discovered: !!d.discovered,
            online: !!d.online,
            metadata: d.metadata || {}
        }));
    }

    get(id) {
        return this.devices.get(id);
    }

    update(id, patch) {
        const d = this.devices.get(id);
        if (!d) return null;
        Object.assign(d, patch);
        this.save();
        return d;
    }

    /**
     * Upsert a device coming from mDNS. Merge with existing device at same IP.
     */
    upsertDiscovered({ name, ip, port, brand, service, metadata }) {
        // Find existing by IP
        let existing = null;
        for (const d of this.devices.values()) {
            if (d.ip === ip) { existing = d; break; }
        }

        if (existing) {
            existing.online = true;
            existing.discovered = true;
            existing.services = Array.from(new Set([...(existing.services || []), service]));
            // Upgrade brand to most controllable one
            existing.brand = preferredBrand(existing.brand, brand);
            // Update preferred port if missing
            if (brand === existing.brand && port) existing.port = port;
            // Better name if previous was just IP
            if ((existing.name === existing.ip || !existing.name) && name) existing.name = name;
            existing.metadata = { ...(existing.metadata || {}), ...(metadata || {}) };
            this.save();
            return existing;
        }

        const id = ipToId(ip);
        const device = {
            id,
            name: name || ip,
            brand,
            ip,
            port: port || defaultPort(brand),
            services: [service],
            discovered: true,
            online: true,
            paired: false,
            metadata: metadata || {}
        };
        this.devices.set(id, device);
        this.save();
        console.log(`[discovery] + ${device.name} (${device.ip}) [${device.services.join(',')}]`);
        return device;
    }

    upsertManual({ name, brand, ip, port }) {
        const id = ipToId(ip);
        const existing = this.devices.get(id);
        if (existing) {
            existing.name = name;
            existing.brand = brand;
            existing.port = port || defaultPort(brand);
            this.save();
            return existing;
        }
        const device = {
            id, name, brand, ip,
            port: port || defaultPort(brand),
            services: [],
            discovered: false,
            online: false,
            paired: false,
            metadata: {}
        };
        this.devices.set(id, device);
        this.save();
        return device;
    }

    remove(id) {
        const ok = this.devices.delete(id);
        if (ok) this.save();
        return ok;
    }
}

// Brand preference order (more controllable wins)
function preferredBrand(a, b) {
    const order = ['androidtv', 'samsung', 'lg', 'roku', 'sony', 'philips', 'cast', 'airplay'];
    const ai = order.indexOf(a), bi = order.indexOf(b);
    if (ai === -1) return b;
    if (bi === -1) return a;
    return ai <= bi ? a : b;
}

function defaultPort(brand) {
    return ({
        androidtv: 6466,
        samsung: 8002,
        lg: 3000,
        roku: 8060,
        sony: 80,
        philips: 1925,
        cast: 8009,
        airplay: 7000
    })[brand] || null;
}

function ipToId(ip) {
    return 'tv_' + ip.replace(/\./g, '_');
}

module.exports = DeviceManager;
