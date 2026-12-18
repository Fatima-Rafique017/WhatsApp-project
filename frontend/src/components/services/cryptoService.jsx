
import { getPrivateKey } from "./keyStore.jsx";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

// BUFFER TO BASE64
const toBase64 = (buffer) => {
  const bytes = new Uint8Array(buffer);

  let binary = "";

  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });

  return btoa(binary);
};

// BASE64 TO BUFFER
const fromBase64 = (value) => {
  const binary = atob(value);

  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes;
};

// IMPORT PUBLIC KEY
const importPublicKey = async (publicKey) => {
  return crypto.subtle.importKey(
    "jwk",
    publicKey,
    {
      name: "RSA-OAEP",
      hash: "SHA-256",
    },
    false,
    ["encrypt"]
  );
};

// ENCRYPT MESSAGE
export const encryptMessage = async (
  message,
  conversationId,
  recipientDevices
) => {
  if (!message || !conversationId) {
    throw new Error(
      "Message or conversation is missing."
    );
  }

  if (
    !Array.isArray(recipientDevices) ||
    recipientDevices.length === 0
  ) {
    throw new Error(
      "No encryption devices available."
    );
  }

  // GENERATE AES KEY
  const aesKey = await crypto.subtle.generateKey(
    {
      name: "AES-GCM",
      length: 256,
    },
    true,
    ["encrypt", "decrypt"]
  );

  // RANDOM IV
  const iv = crypto.getRandomValues(
    new Uint8Array(12)
  );

  const additionalData = encoder.encode(
    `whatsapp-e2ee-v1:${conversationId}`
  );

  // ENCRYPT MESSAGE CONTENT
  const encryptedContent = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
      additionalData,
      tagLength: 128,
    },
    aesKey,
    encoder.encode(message)
  );

  // EXPORT AES KEY
  const rawAESKey = await crypto.subtle.exportKey(
    "raw",
    aesKey
  );

  // REMOVE DUPLICATE DEVICES
  const uniqueDevices = [
    ...new Map(
      recipientDevices.map((device) => [
        device.deviceId,
        device,
      ])
    ).values(),
  ];

  const wrappedKeys = [];

  // ENCRYPT AES KEY FOR EACH DEVICE
  for (const device of uniqueDevices) {
    if (!device.deviceId || !device.publicKey) {
      throw new Error(
        "Invalid recipient device."
      );
    }

    const publicKey = await importPublicKey(
      device.publicKey
    );

    const encryptedKey = await crypto.subtle.encrypt(
      {
        name: "RSA-OAEP",
      },
      publicKey,
      rawAESKey
    );

    wrappedKeys.push({
      deviceId: device.deviceId,
      encryptedKey: toBase64(encryptedKey),
    });
  }

  // ENCRYPTED MESSAGE ENVELOPE
  const envelope = {
    version: 1,
    algorithm: "AES-256-GCM",
    keyAlgorithm: "RSA-OAEP-3072",
    conversationId: String(conversationId),
    iv: toBase64(iv),
    ciphertext: toBase64(encryptedContent),
    wrappedKeys,
  };

  return JSON.stringify(envelope);
};

// DECRYPT MESSAGE
export const decryptMessage = async (
  encryptedMessage,
  deviceId,
  conversationId
) => {
  try {
    const envelope = JSON.parse(encryptedMessage);

    if (
      envelope.version !== 1 ||
      envelope.algorithm !== "AES-256-GCM" ||
      envelope.conversationId !== String(conversationId)
    ) {
      throw new Error(
        "Invalid encrypted message."
      );
    }

    const wrappedKey = envelope.wrappedKeys?.find(
      (item) => item.deviceId === deviceId
    );

    if (!wrappedKey) {
      throw new Error(
        "Message is not encrypted for this device."
      );
    }

    // GET PRIVATE KEY
    const privateKey = await getPrivateKey(deviceId);

    // DECRYPT AES KEY
    const rawAESKey = await crypto.subtle.decrypt(
      {
        name: "RSA-OAEP",
      },
      privateKey,
      fromBase64(wrappedKey.encryptedKey)
    );

    // IMPORT AES KEY
    const aesKey = await crypto.subtle.importKey(
      "raw",
      rawAESKey,
      {
        name: "AES-GCM",
      },
      false,
      ["decrypt"]
    );

    const additionalData = encoder.encode(
      `whatsapp-e2ee-v1:${conversationId}`
    );

    // DECRYPT MESSAGE CONTENT
    const decryptedContent = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: fromBase64(envelope.iv),
        additionalData,
        tagLength: 128,
      },
      aesKey,
      fromBase64(envelope.ciphertext)
    );

    return decoder.decode(decryptedContent);

  } catch (error) {
    console.error(
      "Message decryption failed:",
      error
    );

    throw new Error(
      "Unable to decrypt this message."
    );
  }
};
