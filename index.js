const {
    default: makeWASocket,
    useMultiFileAuthState,
    fetchLatestWaWebVersion,
    Browsers
} = require("@whiskeysockets/baileys");

const pino = require("pino");

const PHONE_NUMBER = process.env.PHONE_NUMBER;

async function startNYX() {
    try {
        console.log("╭━━━━━━━━━━━━━━━━━━╮");
        console.log("       NYX BOT");
        console.log("╰━━━━━━━━━━━━━━━━━━╯");

        if (!PHONE_NUMBER) {
            throw new Error("PHONE_NUMBER environment variable is missing.");
        }

        const number = PHONE_NUMBER.replace(/\D/g, "");

        const { state, saveCreds } =
            await useMultiFileAuthState("./session");

        console.log("Fetching live WhatsApp version...");

        const result = await fetchLatestWaWebVersion();

        if (!result.isLatest) {
            console.log("Could not verify the live WhatsApp version.");
            console.log(result.error || "Version fetch failed.");
            return;
        }

        console.log("WhatsApp version:", result.version.join("."));

        const sock = makeWASocket({
            version: result.version,
            auth: state,
            logger: pino({ level: "silent" }),
            browser: Browsers.macOS("Chrome"),
            printQRInTerminal: false,
            markOnlineOnConnect: true,
            syncFullHistory: false
        });

        sock.ev.on("creds.update", saveCreds);

        let pairingRequested = false;

        sock.ev.on("connection.update", async (update) => {
            const { connection, lastDisconnect } = update;

            if (connection === "connecting") {
                console.log("NYX is connecting to WhatsApp...");
            }

            if (connection === "open") {
                console.log("NYX CONNECTED SUCCESSFULLY!");
                console.log("WhatsApp bot is online.");
            }

            if (connection === "close") {
                const code =
                    lastDisconnect?.error?.output?.statusCode;

                console.log("NYX connection closed.");
                console.log("Disconnect code:", code || "Unknown");

                if (code === 405) {
                    console.log("WhatsApp rejected the client connection.");
                    console.log("Do not keep retrying.");
                } else {
                    console.log("Check the hosting console for details.");
                }
            }

            if (
                !state.creds.registered &&
                !pairingRequested
            ) {
                pairingRequested = true;

                try {
                    await new Promise(resolve =>
                        setTimeout(resolve, 3000)
                    );

                    const code =
                        await sock.requestPairingCode(number);

                    console.log("YOUR NYX PAIRING CODE:");
                    console.log(code);
                    console.log("Enter this code in WhatsApp Linked Devices.");
                } catch (error) {
                    console.log("Pairing failed:", error.message);
                }
            }
        });

    } catch (error) {
        console.error("NYX STARTUP ERROR:", error);
    }
}

startNYX();
