const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason
} = require("@whiskeysockets/baileys");

const pino = require("pino");

async function startNYX() {
  const { state, saveCreds } =
    await useMultiFileAuthState("./session");

  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: "silent" }),
    browser: ["NYX BOT", "Chrome", "1.0.0"]
  });

  sock.ev.on("creds.update", saveCreds);

  if (!state.creds.registered) {
    const number = process.env.PHONE_NUMBER;

    if (!number) {
      console.log("Please configure PHONE_NUMBER first.");
      return;
    }

    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(number);
        console.log("NYX PAIRING CODE:", code);
      } catch (error) {
        console.error("Pairing failed:", error);
      }
    }, 5000);
  }

  sock.ev.on("connection.update", ({ connection, lastDisconnect }) => {
    if (connection === "open") {
      console.log("🔥 NYX CONNECTED SUCCESSFULLY!");
    }

    if (connection === "close") {
  console.log("CONNECTION CLOSED");
  console.log("ERROR DETAILS:", lastDisconnect?.error);
  console.log("STATUS:", lastDisconnect?.error?.output?.statusCode);
}

      if (status !== DisconnectReason.loggedOut) {
        startNYX();
      } else {
        console.log("NYX logged out. Reconnect required.");
      }
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    const msg = messages[0];
    if (!msg?.message || msg.key.fromMe) return;

    const text = msg.message.conversation ||
      msg.message.extendedTextMessage?.text || "";

    if (text.toLowerCase() === ".ping") {
      await sock.sendMessage(msg.key.remoteJid, {
        text: "⚡ NYX IS ONLINE!"
      });
    }
  });
}

startNYX().catch(console.error);
