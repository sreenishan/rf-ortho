// Create a real clinic and its first doctor on a fresh (production or staging) database.
//
//   npm run clinic:create -- --clinic "Sharma Ortho Clinic" --address "12 MG Road, Pune 411001" \
//     --doctor "Dr. Anil Sharma" --mobile 98XXXXXXXX [--reg "MMC 2010/01/1234"] [--phone "+91 20 …"]
//     [--username dr.sharma --email anil@clinic.in]   (then set a password with "Forgot password")
//
// Uses DIRECT_URL (or DATABASE_URL). Everything else (letterhead, fees, more users) is set up in the app:
// Settings → Clinic and Settings → Users & roles. Refuses to run if the mobile number is already a user.
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { pgConfig } from "../src/lib/pg-config.mjs";

try {
  process.loadEnvFile(".env");
} catch {
  // variables may come from the shell
}

process.on("uncaughtException", (e) => {
  console.error(`✘ ${e.message}`);
  process.exit(1);
});

const args = process.argv.slice(2);
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1]?.trim() : undefined;
};
const clinicName = opt("clinic");
const address = opt("address");
const doctor = opt("doctor");
const mobile = opt("mobile")?.replace(/\D/g, "").slice(-10);
if (!clinicName || !address || !doctor || !mobile) {
  console.error('Usage: npm run clinic:create -- --clinic "Name" --address "Address" --doctor "Dr. Name" --mobile 98XXXXXXXX [--reg "Reg no"] [--phone "+91 …"]');
  process.exit(2);
}
if (!/^[6-9]\d{9}$/.test(mobile)) throw new Error("Mobile must be a 10-digit Indian number");

const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!url) throw new Error("Set DIRECT_URL (or DATABASE_URL)");
const prisma = new PrismaClient({ adapter: new PrismaPg(pgConfig(url)) });

const exists = await prisma.user.findUnique({ where: { mobile }, select: { id: true } });
if (exists) throw new Error("That mobile number is already a user");

const { clinic, user } = await prisma.$transaction(async (tx) => {
  const clinic = await tx.clinic.create({
    data: {
      name: clinicName,
      address,
      phone: opt("phone") ?? null,
      letterhead: { headerLines: [clinicName], footer: "", accentHex: "#0F766E", showSignature: true },
      settings: { tokenPrefix: "", defaultFollowUpDays: 14 },
    },
  });
  const user = await tx.user.create({
    data: { clinicId: clinic.id, name: doctor, mobile, role: "DOCTOR", registrationNo: opt("reg") ?? null, username: opt("username")?.toLowerCase() ?? null, email: opt("email")?.toLowerCase() ?? null },
  });
  await tx.auditLog.create({ data: { clinicId: clinic.id, actorId: "system:clinic-create", action: "CREATE", entity: "Clinic", entityId: clinic.id } });
  return { clinic, user };
});
await prisma.$disconnect();
const how = user.username && user.email
  ? `Next: on the sign-in page use "Forgot password" with username ${user.username} and ${user.email} to set a password.`
  : `Sign in with a mobile code to ${mobile.slice(0, 2)}••••••${mobile.slice(-2)} (needs SMS / MSG91), or add --username and --email to use a password.`;
console.log(`✔ Created ${clinic.name} (${clinic.id}) with ${user.name} as doctor (approved). ${how}`);
