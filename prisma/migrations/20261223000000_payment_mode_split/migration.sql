-- Add DEBIT_CARD and CREDIT_CARD to the payment_mode enum.
-- CARD is kept so existing receipts continue to display correctly.
ALTER TYPE "PaymentMode" ADD VALUE IF NOT EXISTS 'DEBIT_CARD';
ALTER TYPE "PaymentMode" ADD VALUE IF NOT EXISTS 'CREDIT_CARD';
