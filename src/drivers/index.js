/**
 * Driver dispatcher. Each brand-specific driver exports:
 *   sendKey(device, action, deviceManager) -> Promise
 *   startPairing(device, deviceManager) -> Promise (optional)
 *   sendPin(device, pin, deviceManager) -> Promise (optional)
 */

const androidtv = require('./androidtv');
const samsung = require('./samsung');
const lg = require('./lg');
const roku = require('./roku');
const sony = require('./sony');
const philips = require('./philips');

const driversByBrand = {
    androidtv,
    samsung,
    lg,
    roku,
    sony,
    philips
};

async function sendKey(device, key, deviceManager) {
    const driver = driversByBrand[device.brand];
    if (!driver) throw new Error(`Marca no soportada: ${device.brand}`);
    return driver.sendKey(device, key, deviceManager);
}

async function startPairing(device, deviceManager) {
    const driver = driversByBrand[device.brand];
    if (!driver || !driver.startPairing) {
        throw new Error(`Esta marca no requiere emparejamiento manual`);
    }
    return driver.startPairing(device, deviceManager);
}

async function sendPin(device, pin, deviceManager) {
    const driver = driversByBrand[device.brand];
    if (!driver || !driver.sendPin) {
        throw new Error(`Esta marca no requiere PIN`);
    }
    return driver.sendPin(device, pin, deviceManager);
}

module.exports = { sendKey, startPairing, sendPin };
