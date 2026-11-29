-- CreateEnum
CREATE TYPE "Role" AS ENUM ('OWNER', 'STAFF', 'TEACHER');

-- CreateEnum
CREATE TYPE "Level" AS ENUM ('A1', 'A2', 'B1', 'B2', 'C1', 'C2');

-- CreateEnum
CREATE TYPE "Mode" AS ENUM ('ONLINE', 'ON_SITE');

-- CreateEnum
CREATE TYPE "EnrolStatus" AS ENUM ('ENROLLED', 'WAITLIST', 'CANCELLED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'STAFF',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Teacher" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "bioEn" TEXT NOT NULL,
    "bioNl" TEXT NOT NULL,
    "bioFr" TEXT NOT NULL,
    "languages" TEXT[],
    "palette" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "userId" TEXT,

    CONSTRAINT "Teacher_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Course" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "level" "Level" NOT NULL,
    "titleEn" TEXT NOT NULL,
    "titleNl" TEXT NOT NULL,
    "titleFr" TEXT NOT NULL,
    "summaryEn" TEXT NOT NULL,
    "summaryNl" TEXT NOT NULL,
    "summaryFr" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "weeks" INTEGER NOT NULL,
    "startMinute" INTEGER NOT NULL,
    "durationMin" INTEGER NOT NULL,
    "capacity" INTEGER NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "mode" "Mode" NOT NULL,
    "palette" TEXT NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "teacherId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Course_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Enrolment" (
    "id" TEXT NOT NULL,
    "enrolNo" SERIAL NOT NULL,
    "token" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "status" "EnrolStatus" NOT NULL,
    "placement" "Level",
    "locale" TEXT NOT NULL DEFAULT 'en',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Enrolment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TestQuestion" (
    "id" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "level" "Level" NOT NULL,
    "prompt" TEXT NOT NULL,
    "options" TEXT[],
    "correct" INTEGER NOT NULL,

    CONSTRAINT "TestQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TestAttempt" (
    "id" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "correct" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "level" "Level" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TestAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL,
    "messageNo" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "handled" BOOLEAN NOT NULL DEFAULT false,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityLog" (
    "id" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Teacher_userId_key" ON "Teacher"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Course_slug_key" ON "Course"("slug");

-- CreateIndex
CREATE INDEX "Course_published_language_level_idx" ON "Course"("published", "language", "level");

-- CreateIndex
CREATE UNIQUE INDEX "Enrolment_enrolNo_key" ON "Enrolment"("enrolNo");

-- CreateIndex
CREATE UNIQUE INDEX "Enrolment_token_key" ON "Enrolment"("token");

-- CreateIndex
CREATE INDEX "Enrolment_courseId_status_createdAt_idx" ON "Enrolment"("courseId", "status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "TestQuestion_language_position_key" ON "TestQuestion"("language", "position");

-- CreateIndex
CREATE UNIQUE INDEX "Message_messageNo_key" ON "Message"("messageNo");

-- AddForeignKey
ALTER TABLE "Teacher" ADD CONSTRAINT "Teacher_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Course" ADD CONSTRAINT "Course_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "Teacher"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enrolment" ADD CONSTRAINT "Enrolment_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- One active enrolment per email and course (a cancelled one can be redone).
CREATE UNIQUE INDEX enrolment_one_active_per_email ON "Enrolment" ("courseId", lower("email")) WHERE "status" IN ('ENROLLED', 'WAITLIST');

-- Business-rule CHECKs.
ALTER TABLE "Course" ADD CONSTRAINT course_numbers CHECK ("weeks" BETWEEN 1 AND 52 AND "startMinute" BETWEEN 0 AND 1439 AND "durationMin" BETWEEN 30 AND 300 AND "capacity" BETWEEN 1 AND 60 AND "priceCents" BETWEEN 0 AND 500000);
ALTER TABLE "TestQuestion" ADD CONSTRAINT question_correct CHECK ("correct" >= 0 AND "correct" < array_length("options", 1));
ALTER TABLE "TestAttempt" ADD CONSTRAINT attempt_scores CHECK ("correct" >= 0 AND "correct" <= "total" AND "total" BETWEEN 1 AND 60);
