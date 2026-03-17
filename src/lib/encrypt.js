export function encryptMessage(message, key) {
  let encrypted = "";

  for (let i = 0; i < message.length; i++) {
    const messageChar = message.charCodeAt(i);
    const keyChar = key.charCodeAt(i % key.length);

    encrypted += String.fromCharCode(messageChar ^ keyChar);
  }

  return btoa(encrypted); // base64 encode for safe storage
}


export function decryptMessage(encryptedMessage, key) {
  const decoded = atob(encryptedMessage);
  let decrypted = "";

  for (let i = 0; i < decoded.length; i++) {
    const encryptedChar = decoded.charCodeAt(i);
    const keyChar = key.charCodeAt(i % key.length);

    decrypted += String.fromCharCode(encryptedChar ^ keyChar);
  }

  return decrypted;
}


export function generateQKDKey(length = 32) {
  const aliceBits = []
  const aliceBases = []
  const bobBases = []
  const sharedKey = []

  const bases = ["+", "x"]

  for (let i = 0; i < length; i++) {

    // Alice generates random bit
    const bit = Math.round(Math.random())
    aliceBits.push(bit)

    // Alice randomly chooses basis
    const aliceBasis = bases[Math.floor(Math.random() * 2)]
    aliceBases.push(aliceBasis)

    // Bob randomly chooses basis
    const bobBasis = bases[Math.floor(Math.random() * 2)]
    bobBases.push(bobBasis)

    // If bases match, keep the bit
    if (aliceBasis === bobBasis) {
      sharedKey.push(bit)
    }
  }

  return sharedKey.join("")
}