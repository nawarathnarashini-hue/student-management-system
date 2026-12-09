import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

const baseUrl = process.env.TEST_BASE_URL ?? "http://127.0.0.1:3000";
const adminEmail = process.env.TEST_ADMIN_EMAIL ?? process.env.ADMIN_EMAIL;
const adminPassword = process.env.TEST_ADMIN_PASSWORD ?? process.env.ADMIN_PASSWORD;
if (!adminEmail || !adminPassword) {
  throw new Error("Set TEST_ADMIN_EMAIL/TEST_ADMIN_PASSWORD or ADMIN_EMAIL/ADMIN_PASSWORD before running integration tests.");
}

class CookieClient {
  cookies = new Map();

  cookie(name) {
    return this.cookies.get(name);
  }

  async request(path, options = {}) {
    const headers = new Headers(options.headers);
    const { json, ...requestOptions } = options;
    if (!headers.has("cookie") && this.cookies.size) {
      headers.set(
        "cookie",
        [...this.cookies.entries()].map(([name, value]) => `${name}=${value}`).join("; "),
      );
    }

    let body = requestOptions.body;
    if (json !== undefined) {
      headers.set("content-type", "application/json");
      body = JSON.stringify(json);
    }
    const response = await fetch(new URL(path, baseUrl), {
      ...requestOptions,
      headers,
      body,
    });
    for (const setCookie of response.headers.getSetCookie()) {
      const pair = setCookie.split(";", 1)[0];
      const separator = pair.indexOf("=");
      if (separator < 1) continue;
      const name = pair.slice(0, separator);
      const value = pair.slice(separator + 1);
      if (value) this.cookies.set(name, value);
      else this.cookies.delete(name);
    }
    return response;
  }
}

async function readJson(response) {
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

test("authentication, role authorization, and management API smoke tests", async () => {
  const admin = new CookieClient();
  const student = new CookieClient();
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
  const studentEmail = `api-smoke-${suffix.toLowerCase()}@example.test`;
  const studentPassword = `Smoke!2026${suffix}a`;
  let studentProfileId;
  let courseId;
  let enrollmentId;
  let eventId;
  let adminAuthenticated = false;
  let fixturesCleaned = false;

  async function cleanupFixtures() {
    if (eventId) {
      const response = await admin.request(`/api/calendar-events/${eventId}`, { method: "DELETE" });
      assert.ok([200, 404].includes(response.status), `event cleanup returned ${response.status}`);
    }
    if (enrollmentId) {
      const response = await admin.request(`/api/enrollments/${enrollmentId}`, { method: "DELETE" });
      assert.ok([200, 404].includes(response.status), `enrollment cleanup returned ${response.status}`);
    }
    if (studentProfileId) {
      const response = await admin.request(`/api/students/${studentProfileId}`, { method: "DELETE" });
      assert.ok([200, 404].includes(response.status), `student cleanup returned ${response.status}`);
    }
    if (courseId) {
      const response = await admin.request(`/api/courses/${courseId}`, { method: "DELETE" });
      assert.ok([200, 404].includes(response.status), `course cleanup returned ${response.status}`);
    }
    fixturesCleaned = true;
  }

  try {
    const unauthenticated = await new CookieClient().request("/api/stats");
    assert.equal(unauthenticated.status, 403);

    const invalidLogin = await admin.request("/api/auth/login", {
      method: "POST",
      json: { email: adminEmail, password: "not-the-password" },
    });
    assert.equal(invalidLogin.status, 401);

    const login = await admin.request("/api/auth/login", {
      method: "POST",
      json: { email: adminEmail, password: adminPassword },
    });
    assert.equal(login.status, 200);
    adminAuthenticated = true;
    assert.ok(admin.cookie("access_token"));
    assert.ok(admin.cookie("refresh_token"));

    const stats = await admin.request("/api/stats");
    assert.equal(stats.status, 200);
    const passwordValidation = await admin.request("/api/auth/password", {
      method: "POST",
      json: { currentPassword: "wrong", newPassword: "short" },
    });
    assert.equal(passwordValidation.status, 400);

    const oldRefreshToken = admin.cookie("refresh_token");
    const refresh = await admin.request("/api/auth/refresh", { method: "POST" });
    assert.equal(refresh.status, 200);
    assert.notEqual(admin.cookie("refresh_token"), oldRefreshToken);
    const replayClient = new CookieClient();
    const replay = await replayClient.request("/api/auth/refresh", {
      method: "POST",
      headers: { cookie: `refresh_token=${oldRefreshToken}` },
    });
    assert.equal(replay.status, 401);

    const invalidQuery = await admin.request("/api/students?page=0");
    assert.equal(invalidQuery.status, 400);

    const weakPasswordStudent = await admin.request("/api/students", {
      method: "POST",
      json: {
        name: `API Smoke ${suffix}`,
        email: studentEmail,
        password: "Student@123",
        studentId: `SMOKE-${suffix}`,
      },
    });
    assert.equal(weakPasswordStudent.status, 400);

    const studentResponse = await admin.request("/api/students", {
      method: "POST",
      json: {
        name: `API Smoke ${suffix}`,
        email: studentEmail,
        password: studentPassword,
        studentId: `SMOKE-${suffix}`,
        status: "ACTIVE",
      },
    });
    assert.equal(studentResponse.status, 201);
    const createdStudent = await readJson(studentResponse);
    studentProfileId = createdStudent.id;

    const studentUpdate = await admin.request(`/api/students/${studentProfileId}`, {
      method: "PATCH",
      json: { name: `API Smoke Updated ${suffix}` },
    });
    assert.equal(studentUpdate.status, 200);

    const courseResponse = await admin.request("/api/courses", {
      method: "POST",
      json: {
        code: `SM${suffix}`,
        title: `API Smoke Course ${suffix}`,
        instructor: "Integration Test",
        courseType: "CORE",
        credits: 3,
        capacity: 5,
      },
    });
    assert.equal(courseResponse.status, 201);
    const createdCourse = await readJson(courseResponse);
    courseId = createdCourse.id;

    const courseUpdate = await admin.request(`/api/courses/${courseId}`, {
      method: "PATCH",
      json: { title: `API Smoke Course Updated ${suffix}` },
    });
    assert.equal(courseUpdate.status, 200);

    const enrollmentResponse = await admin.request("/api/enrollments", {
      method: "POST",
      json: { studentId: studentProfileId, courseId },
    });
    assert.equal(enrollmentResponse.status, 201);
    enrollmentId = (await readJson(enrollmentResponse)).id;

    const duplicateEnrollment = await admin.request("/api/enrollments", {
      method: "POST",
      json: { studentId: studentProfileId, courseId },
    });
    assert.equal(duplicateEnrollment.status, 409);

    const studentLogin = await student.request("/api/auth/login", {
      method: "POST",
      json: { email: studentEmail, password: studentPassword },
    });
    assert.equal(studentLogin.status, 200);
    const ownProfileResponse = await student.request("/api/students/me");
    assert.equal(ownProfileResponse.status, 200);
    assert.equal((await readJson(ownProfileResponse)).id, studentProfileId);
    const ownProfileUpdate = await student.request("/api/students/me", {
      method: "PATCH",
      json: { name: `API Smoke Student Updated ${suffix}`, phone: "+94770001122" },
    });
    assert.equal(ownProfileUpdate.status, 200);
    assert.equal((await readJson(ownProfileUpdate)).phone, "+94770001122");
    const forbiddenOtherProfile = await student.request(`/api/students/${studentProfileId}`, {
      method: "PATCH",
      json: { name: "Unauthorized update" },
    });
    assert.equal(forbiddenOtherProfile.status, 403);
    const forbiddenStats = await student.request("/api/stats");
    assert.equal(forbiddenStats.status, 403);
    const forbiddenPasswordChange = await student.request("/api/auth/password", {
      method: "POST",
      json: { currentPassword: studentPassword, newPassword: "Asecure!NewPassword123" },
    });
    assert.equal(forbiddenPasswordChange.status, 403);

    const startAt = "2031-02-14T03:30:00.000Z";
    const eventResponse = await admin.request("/api/calendar-events", {
      method: "POST",
      json: {
        title: `API Smoke Event ${suffix}`,
        category: "CLASS",
        courseId,
        startAt,
        endAt: "2031-02-14T04:30:00.000Z",
      },
    });
    assert.equal(eventResponse.status, 201);
    const createdEvent = await readJson(eventResponse);
    eventId = createdEvent.id;
    assert.equal(createdEvent.startAt, startAt);
    assert.equal(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Colombo",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date(createdEvent.startAt)),
      "09:00",
    );

    const studentEventsResponse = await student.request("/api/calendar-events");
    assert.equal(studentEventsResponse.status, 200);
    const studentEvents = await readJson(studentEventsResponse);
    assert.ok(studentEvents.some((event) => event.id === eventId));

    const eventUpdate = await admin.request(`/api/calendar-events/${eventId}`, {
      method: "PATCH",
      json: { title: `API Smoke Event Updated ${suffix}` },
    });
    assert.equal(eventUpdate.status, 200);
    assert.equal((await readJson(eventUpdate)).title, `API Smoke Event Updated ${suffix}`);
    const malformedEvent = await admin.request("/api/calendar-events", {
      method: "POST",
      body: "{",
      headers: { "content-type": "application/json" },
    });
    assert.equal(malformedEvent.status, 400);

    await cleanupFixtures();
    const deletedStudentLogin = await new CookieClient().request("/api/auth/login", {
      method: "POST",
      json: { email: studentEmail, password: studentPassword },
    });
    assert.equal(deletedStudentLogin.status, 401);
    const logout = await admin.request("/api/auth/logout", { method: "POST" });
    assert.equal(logout.status, 200);
    const refreshAfterLogout = await admin.request("/api/auth/refresh", { method: "POST" });
    assert.equal(refreshAfterLogout.status, 401);
  } finally {
    if (adminAuthenticated && !fixturesCleaned) await cleanupFixtures();
  }
});
