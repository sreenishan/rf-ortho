// Go-live check for MSG91: sends a real OTP to a staff phone and verifies the code you type.
//   npm run otp:test -- 98XXXXXXXX   (scripts/otp-test.mts)
// MSG91 can report "success" even when it won't deliver (e.g. a wrong key or an unapproved DLT template), so only a
// code that actually arrives proves the setup. Uses MSG91_AUTH_KEY / MSG91_OTP_TEMPLATE_ID from the environment.
import { createInterface } from "node:readline/promises";
import { Msg91Otp } from "../src/adapters/otp/msg91";

// Plain messages, no stack traces, for whoever runs this at go-live.
process.on("uncaughtException", (e) => {
  console.error(`✘ ${e.message}`);
  process.exit(1);
});

try {
  process.loadEnvFile(".env");
} catch {
  // variables may come from the shell
}

const mobile = process.argv[2];
if (!mobile || !/^[6-9]\d{9}$/.test(mobile.replace(/\D/g, "").slice(-10))) {
  console.error("Usage: npm run otp:test -- 98XXXXXXXX   (a staff phone you can read)");
  process.exit(2);
}

const client = new Msg91Otp({
  authKey: process.env.MSG91_AUTH_KEY ?? "",
  templateId: process.env.MSG91_OTP_TEMPLATE_ID ?? "",
  baseUrl: process.env.MSG91_BASE_URL,
});

const sent = await client.send(mobile);
console.log(`MSG91 accepted the request (request_id ${sent.requestId}). Waiting for the SMS…`);
const rl = createInterface({ input: process.stdin, output: process.stdout });
const code = (await rl.question("Type the 6-digit code you received (or press Enter if none arrived): ")).trim();
rl.close();
if (!code) {
  console.error("No SMS: check the DLT template/sender ID approval and the auth key in the MSG91 dashboard (Reports → OTP).");
  process.exit(1);
}
const result = await client.verify(mobile, code);
console.log(result.ok ? "✔ Verified: MSG91 OTP is working end to end." : `✘ Not verified (${result.reason}).`);
process.exit(result.ok ? 0 : 1);
