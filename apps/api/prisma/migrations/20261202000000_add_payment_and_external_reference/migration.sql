-- CreateEnum
CREATE TYPE "Gateway" AS ENUM ('MercadoPago');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('AwaitingConfirmation', 'Confirmed', 'NotApproved');

-- CreateTable
CREATE TABLE "Payment" (
    "id" UUID NOT NULL,
    "creditOrderId" UUID NOT NULL,
    "gateway" "Gateway" NOT NULL,
    "gatewayPaymentId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "status" "PaymentStatus" NOT NULL,
    "payload" JSON NOT NULL,
    "signatureVerified" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmedAt" TIMESTAMP(3),

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Payment_gatewayPaymentId_key" ON "Payment"("gatewayPaymentId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_creditOrderId_key" ON "Payment"("creditOrderId");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_creditOrderId_fkey" FOREIGN KEY ("creditOrderId") REFERENCES "CreditOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "CreditOrder" ADD COLUMN "external_reference" TEXT;
