import "dotenv/config";
import bcrypt from "bcryptjs";
import pg from "pg";
import { requireStrongPassword } from "../scripts/password-policy.mjs";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function seed() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL must be set before seeding.");
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!adminEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
    throw new Error("ADMIN_EMAIL must be a valid email address.");
  }
  const adminPassword = requireStrongPassword("ADMIN_PASSWORD", process.env.ADMIN_PASSWORD);
  const studentPassword = requireStrongPassword("SEED_STUDENT_PASSWORD", process.env.SEED_STUDENT_PASSWORD);

  try {
    const adminHash = await bcrypt.hash(adminPassword, 12);
    const studentHash = await bcrypt.hash(studentPassword, 12);
    await pool.query(
      `INSERT INTO "User" ("id","name","email","password","role","updatedAt")
       VALUES ('seed-admin','System Administrator',$1,$2,'ADMIN',NOW())
       ON CONFLICT ("email") DO UPDATE SET
         "name"=EXCLUDED."name","password"=EXCLUDED."password","role"='ADMIN',"updatedAt"=NOW()
       RETURNING "id"`,
      [adminEmail, adminHash],
    );

    const student = await pool.query(
      `INSERT INTO "User" ("id","name","email","password","role","updatedAt")
       VALUES ('seed-student','Aarav Silva','student@educore.edu',$1,'STUDENT',NOW())
       ON CONFLICT ("email") DO UPDATE SET "name"=EXCLUDED."name","password"=EXCLUDED."password"
       RETURNING "id"`,
      [studentHash],
    );

    await pool.query(
      `INSERT INTO "Student" ("id","userId","studentId","phone","address","status","updatedAt")
       VALUES ('seed-student-profile',$1,'STU-2026-001','+94 77 123 4567','Colombo, Sri Lanka','ACTIVE',NOW())
       ON CONFLICT ("userId") DO NOTHING`,
      [student.rows[0].id],
    );

    await pool.query(
      `INSERT INTO "Course" ("id","code","title","description","instructor","courseType","credits","capacity","status","updatedAt")
       VALUES
       ('seed-course-1','CS101','Introduction to Computing','Programming foundations and computer science principles','Dr. N. Fernando','CORE',3,30,'ACTIVE',NOW()),
       ('seed-course-2','BM201','Business Management','Core principles of modern business and leadership','Prof. K. Perera','ELECTIVE',4,25,'ACTIVE',NOW()),
       ('seed-course-3','EN102','Academic English','Professional reading, writing and presentation skills','Ms. S. Jayasinghe','CORE',3,30,'ACTIVE',NOW())
       ON CONFLICT ("code") DO NOTHING`,
    );

    await pool.query(
      `INSERT INTO "Enrollment" ("id","studentId","courseId")
       SELECT 'seed-enrollment-1','seed-student-profile','seed-course-1'
       WHERE EXISTS (SELECT 1 FROM "Student" WHERE "id"='seed-student-profile')
       ON CONFLICT ("studentId","courseId") DO NOTHING`,
    );

    const todayParts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Colombo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const part = (type) => todayParts.find((item) => item.type === type)?.value ?? "";
    const todayKey = `${part("year")}-${part("month")}-${part("day")}`;
    const colomboDateTime = (daysFromToday, hour, minute = 0) => {
      const date = new Date(`${todayKey}T12:00:00.000Z`);
      date.setUTCDate(date.getUTCDate() + daysFromToday);
      const key = date.toISOString().slice(0, 10);
      const localValue = `${key}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00+05:30`;
      return new Date(localValue).toISOString();
    };
    const sampleEvents = [
      {
        id: "seed-calendar-class",
        title: "Introduction to Computing",
        description: "Weekly lecture and lab briefing.",
        category: "CLASS",
        location: "Room A1",
        startAt: colomboDateTime(1, 9),
        endAt: colomboDateTime(1, 10, 30),
        courseId: "seed-course-1",
      },
      {
        id: "seed-calendar-assignment",
        title: "Programming fundamentals assignment",
        description: "Submit the completed programming exercise.",
        category: "ASSIGNMENT",
        location: "Online submission",
        startAt: colomboDateTime(5, 23),
        endAt: colomboDateTime(5, 23, 30),
        courseId: "seed-course-1",
      },
      {
        id: "seed-calendar-exam",
        title: "Computing midterm examination",
        description: "Bring your student identification.",
        category: "EXAM",
        location: "Examination Hall",
        startAt: colomboDateTime(9, 9),
        endAt: colomboDateTime(9, 11),
        courseId: "seed-course-1",
      },
      {
        id: "seed-calendar-holiday",
        title: "Academic holiday",
        description: "No scheduled classes.",
        category: "HOLIDAY",
        location: null,
        startAt: colomboDateTime(15, 0),
        endAt: colomboDateTime(15, 23, 59),
        courseId: null,
      },
    ];
    for (const event of sampleEvents) {
      await pool.query(
        `INSERT INTO "CalendarEvent" ("id","title","description","category","location","startAt","endAt","courseId","updatedAt")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
         ON CONFLICT ("id") DO UPDATE SET
           "title"=EXCLUDED."title","description"=EXCLUDED."description","category"=EXCLUDED."category",
           "location"=EXCLUDED."location","startAt"=EXCLUDED."startAt","endAt"=EXCLUDED."endAt",
           "courseId"=EXCLUDED."courseId","updatedAt"=NOW()`,
        [event.id, event.title, event.description, event.category, event.location, event.startAt, event.endAt, event.courseId],
      );
    }

    console.log(`Seed completed for administrator ${adminEmail}.`);
  } finally {
    await pool.end();
  }
}

seed().catch((error) => {
  console.error("Seed failed:", error);
  process.exitCode = 1;
});
