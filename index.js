const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason
} = require("@whiskeysockets/baileys");

const pino = require("pino");

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

async function startNYX() {
  console.log("Starting NYX...");

  const { state, saveCreds } =
    await useMultiFileAuthState("./session");

  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: "silent" }),
    browser: ["NYX", "Chrome", "1.0.0"],
    printQRInTerminal: false
  });

  sock.ev.on("creds.update", saveCreds);

  // PHONE NUMBER PAIRING
  if (!state.creds.registered) {
    const number = String(
      process.env.PHONE_NUMBER || ""
    ).replace(/\D/g, "");

    if (!number) {
      console.log("ERROR: PHONE_NUMBER is missing.");
      return;
    }

    try {
      await sleep(3000);

      console.log("Requesting NYX pairing code...");

      const code = await sock.requestPairingCode(number);

      console.log("--------------------------------");
      console.log("NYX PAIRING CODE:", code);
      console.log("--------------------------------");
      console.log("Open WhatsApp > Linked Devices");
      console.log("Choose Link with phone number instead.");
    } catch (error) {
      console.error("PAIRING ERROR:", error.message);
    }
  }

  // CONNECTION STATUS
  sock.ev.on("connection.update", update => {
    const { connection, lastDisconnect } = update;

    if (connection === "connecting") {
      console.log("NYX is connecting...");
    }

    if (connection === "open") {
      console.log("NYX CONNECTED SUCCESSFULLY!");
    }

    if (connection === "close") {
      const status =
        lastDisconnect?.error?.output?.statusCode;

      console.log("NYX CONNECTION CLOSED");
      console.log("STATUS:", status);

      if (status === DisconnectReason.loggedOut) {
        console.log("WhatsApp session logged out.");
      } else if (status === 405) {
        console.log("WhatsApp rejected the connection.");
        console.log("Do not keep requesting new codes.");
      } else {
        console.log("Check the connection before restarting.");
      }
    }
  });

  // MESSAGE COMMANDS
  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const msg of messages) {
      if (!msg.message || msg.key.fromMe) continue;

      const body =
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text ||
        "";

      if (body.trim().toLowerCase() === ".ping") {
        await sock.sendMessage(msg.key.remoteJid, {
          text: "⚡ NYX IS ONLINE!"
        });
      }
    }
  });
}

startNYX().catch(error => {
  console.error("NYX STARTUP ERROR:", error);
});
