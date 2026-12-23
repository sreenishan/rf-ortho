import { z } from "zod";

export const feeItemSchema = z.object({
  label: z.string().trim().min(1, "Enter what the fee is for").max(60),
  amountInr: z.coerce.number().int("Whole rupees only").min(0).max(500_000),
});
export type FeeItem = z.infer<typeof feeItemSchema>;

export const PAYMENT_MODES = ["CASH", "UPI", "DEBIT_CARD", "CREDIT_CARD", "OTHER"] as const;
export const PAYMENT_MODE_LABEL: Record<string, string> = {
  CASH: "Cash", UPI: "UPI", DEBIT_CARD: "Debit card", CREDIT_CARD: "Credit card",
  CARD: "Card", // legacy label for existing receipts
  OTHER: "Other",
};

export const receiptSchema = z
  .object({
    patientId: z.string().cuid(),
    appointmentId: z.string().cuid().nullable().optional(),
    items: z.array(feeItemSchema).min(1, "Add at least one fee").max(12),
    mode: z.enum([...PAYMENT_MODES, "CARD"] as [string, ...string[]]),
    reference: z.string().trim().max(40).optional().transform((v) => v || undefined),
  })
  .refine((v) => v.items.reduce((a, i) => a + i.amountInr, 0) > 0, { message: "The total must be more than ₹0", path: ["items"] });
export type ReceiptInput = z.input<typeof receiptSchema>;

export const voidSchema = z.object({ reason: z.string().trim().min(3, "Say why the receipt is void").max(160) });

export const feesSchema = z.array(feeItemSchema).max(12);

/** Starting fee list until the clinic sets its own (Settings → Clinic → Fees). The first item is the default. */
export const DEFAULT_FEES: FeeItem[] = [
  { label: "Consultation", amountInr: 600 },
  { label: "Follow-up consultation", amountInr: 400 },
  { label: "X-ray review", amountInr: 200 },
  { label: "Dressing", amountInr: 300 },
  { label: "Plaster / slab", amountInr: 800 },
  { label: "Joint injection (procedure)", amountInr: 1000 },
];
