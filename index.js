const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason
} = require("@whiskeysockets/baileys");

const pino = require("pino");

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

let reconnectTimer;
let retryCount = 0;
let isStarting = false;

async function startNYX() {
  if (isStarting) return;
  isStarting = true;

  try {
    const { state, saveCreds } =
      await useMultiFileAuthState("./session");

    const sock = makeWASocket({
      auth: state,
      logger: pino({ level: "silent" }),
      browser: ["NYX BOT", "Chrome", "1.0.0"]
    });

    let pairingRequested = false;

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", async update => {
      const { connection, qr, lastDisconnect } = update;

      // Request pairing code when WhatsApp is ready
      if (qr && !state.creds.registered && !pairingRequested) {
        pairingRequested = true;

        const number = String(
          process.env.PHONE_NUMBER || ""
        ).replace(/\D/g, "");

        if (!number) {
          console.log("PHONE_NUMBER is missing!");
          return;
        }

        try {
          await sleep(1000);

          const code = await sock.requestPairingCode(number);

          console.log("================================");
          console.log("NYX PAIRING CODE:", code);
          console.log("================================");
          console.log("Enter this code in WhatsApp Linked Devices.");
        } catch (error) {
          console.error("PAIRING ERROR:", error.message);
        }
      }

      if (connection === "open") {
        retryCount = 0;
        console.log("🔥 NYX CONNECTED SUCCESSFULLY!");
      }

      if (connection === "close") {
        const status =
          lastDisconnect?.error?.output?.statusCode;

        isStarting = false;

        console.log("NYX CONNECTION CLOSED");
        console.log("STATUS CODE:", status);

        if (status === DisconnectReason.loggedOut) {
          console.log("Session logged out. New pairing required.");
          return;
        }

        if (retryCount >= 5) {
          console.log("Too many retries. Check the connection.");
          return;
        }

        retryCount++;

        clearTimeout(reconnectTimer);

        reconnectTimer = setTimeout(() => {
          startNYX().catch(console.error);
        }, 5000);
      }
    });

    sock.ev.on("messages.upsert", async ({ messages }) => {
      const msg = messages[0];

      if (!msg?.message || msg.key.fromMe) return;

      const body =
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text ||
        "";

      if (body.trim().toLowerCase() === ".ping") {
        await sock.sendMessage(msg.key.remoteJid, {
          text: "⚡ NYX IS ONLINE!"
        });
      }
    });

  } catch (error) {
    isStarting = false;
    console.error("NYX START ERROR:", error);
  }
}

startNYX();
