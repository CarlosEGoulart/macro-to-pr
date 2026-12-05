-- CreateEnum
CREATE TYPE "ExecutionResultDecision" AS ENUM ('Approved', 'Rejected');

-- AlterTable
ALTER TABLE "ExecutionResult" ADD COLUMN     "decision" "ExecutionResultDecision" DEFAULT NULL,
ADD COLUMN     "decisionReason" TEXT,
ADD COLUMN     "decidedAt" TIMESTAMP(3);
