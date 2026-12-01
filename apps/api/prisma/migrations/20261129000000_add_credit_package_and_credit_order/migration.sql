-- CreateEnum
CREATE TYPE "CreditOrderStatus" AS ENUM ('AwaitingPayment', 'Paid', 'NotPaid');

-- CreateTable
CREATE TABLE "CreditPackage" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "creditsAmount" INTEGER NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CreditPackage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreditOrder" (
    "id" UUID NOT NULL,
    "developerId" UUID NOT NULL,
    "packageId" UUID NOT NULL,
    "creditsAmount" INTEGER NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "status" "CreditOrderStatus" NOT NULL DEFAULT 'AwaitingPayment',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" TIMESTAMP(3),

    CONSTRAINT "CreditOrder_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "CreditOrder" ADD CONSTRAINT "CreditOrder_developerId_fkey" FOREIGN KEY ("developerId") REFERENCES "Developer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreditOrder" ADD CONSTRAINT "CreditOrder_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "CreditPackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
