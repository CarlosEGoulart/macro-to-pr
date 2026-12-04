-- CreateEnum
CREATE TYPE "ExecutionAttemptStatus" AS ENUM ('Executing', 'CompletedWithResult', 'Failed');

-- CreateTable
CREATE TABLE "ExecutionAttempt" (
    "id" UUID NOT NULL,
    "taskId" UUID NOT NULL,
    "status" "ExecutionAttemptStatus" NOT NULL DEFAULT 'Executing',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "failureReason" TEXT,
    "creditConsumed" INTEGER NOT NULL DEFAULT 1,
    "creditRefunded" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ExecutionAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExecutionResult" (
    "id" UUID NOT NULL,
    "executionAttemptId" UUID NOT NULL,
    "diff" JSON NOT NULL,
    "filesChanged" INTEGER NOT NULL,
    "summary" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExecutionResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ExecutionResult_executionAttemptId_key" ON "ExecutionResult"("executionAttemptId");

-- AddForeignKey
ALTER TABLE "ExecutionAttempt" ADD CONSTRAINT "ExecutionAttempt_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExecutionResult" ADD CONSTRAINT "ExecutionResult_executionAttemptId_fkey" FOREIGN KEY ("executionAttemptId") REFERENCES "ExecutionAttempt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
