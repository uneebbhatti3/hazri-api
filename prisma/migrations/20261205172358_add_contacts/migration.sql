-- CreateEnum
CREATE TYPE "contact_role" AS ENUM ('OWNER', 'PRINCIPAL', 'OFFICE_STAFF', 'TEACHER', 'OTHER');

-- CreateTable
CREATE TABLE "contacts" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "school_name" TEXT NOT NULL,
    "role" "contact_role" NOT NULL,
    "city" TEXT,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "student_count" INTEGER,
    "message" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "contacts_pkey" PRIMARY KEY ("id")
);
