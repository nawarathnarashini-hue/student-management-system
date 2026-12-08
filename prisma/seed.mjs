import "dotenv/config";
import bcrypt from "bcryptjs";
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function seed() {
  const adminPassword = await bcrypt.hash("Admin@123", 10);
  const studentPassword = await bcrypt.hash("Student@123", 10);
  const admin = await pool.query(
    `INSERT INTO "User" ("id","name","email","password","role","updatedAt")
     VALUES ('seed-admin','System Administrator','admin@educore.edu',$1,'ADMIN',NOW())
     ON CONFLICT ("email") DO UPDATE SET "name"=EXCLUDED."name"
     RETURNING "id"`,
    [adminPassword],
  );

  const student = await pool.query(
    `INSERT INTO "User" ("id","name","email","password","role","updatedAt")
     VALUES ('seed-student','Aarav Silva','student@educore.edu',$1,'STUDENT',NOW())
     ON CONFLICT ("email") DO UPDATE SET "name"=EXCLUDED."name"
     RETURNING "id"`,
    [studentPassword],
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
  console.log("Seed completed:", admin.rows[0].id ? "admin and sample data ready" : "ready");
  await pool.end();
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
