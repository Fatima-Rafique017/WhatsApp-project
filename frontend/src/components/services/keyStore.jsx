
const DB_NAME = "WhatsAppE2EE";
const DB_VERSION = 1;
const STORE_NAME = "devices";

// OPEN INDEXED DB
const openDatabase = () => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(
      DB_NAME,
      DB_VERSION
    );

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, {
          keyPath: "deviceId",
        });
      }
    };

    request.onsuccess = () => resolve(request.result);

    request.onerror = () => reject(request.error);
  });
};

// SAVE DEVICE
const saveDevice = async (device) => {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(
      STORE_NAME,
      "readwrite"
    );

    transaction.objectStore(STORE_NAME).put(device);

    transaction.oncomplete = () => {
      db.close();
      resolve(true);
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
};

// GET DEVICE
const getDevice = async (deviceId) => {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(
      STORE_NAME,
      "readonly"
    );

    const request = transaction
      .objectStore(STORE_NAME)
      .get(deviceId);

    request.onsuccess = () => {
      db.close();
      resolve(request.result || null);
    };

    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
};

// GENERATE OR GET DEVICE IDENTITY
export const getDeviceIdentity = async () => {
  if (!window.crypto?.subtle || !window.indexedDB) {
    throw new Error(
      "Secure browser storage is not supported."
    );
  }

  const deviceIdKey = "whatsapp-e2ee-device-id";

  let deviceId = localStorage.getItem(deviceIdKey);

  if (!deviceId) {
    deviceId = crypto.randomUUID();

    localStorage.setItem(deviceIdKey, deviceId);
  }

  let device = await getDevice(deviceId);

  if (!device) {
    const keyPair = await crypto.subtle.generateKey(
      {
        name: "RSA-OAEP",
        modulusLength: 3072,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: "SHA-256",
      },
      false,
      ["encrypt", "decrypt"]
    );

    const publicKey = await crypto.subtle.exportKey(
      "jwk",
      keyPair.publicKey
    );

    device = {
      deviceId,
      publicKey,
      privateKey: keyPair.privateKey,
      createdAt: new Date().toISOString(),
    };

    await saveDevice(device);
  }

  return {
    deviceId: device.deviceId,
    publicKey: device.publicKey,
  };
};

// GET PRIVATE KEY
export const getPrivateKey = async (deviceId) => {
  const device = await getDevice(deviceId);

  if (!device?.privateKey) {
    throw new Error(
      "Private key not found on this device."
    );
  }

  return device.privateKey;
};
