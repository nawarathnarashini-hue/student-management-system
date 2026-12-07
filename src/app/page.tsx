export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-xl md:grid-cols-2">

        {/* Left Side */}
        <div className="flex flex-col justify-center bg-blue-950 p-10 text-white">
          <h1 className="mb-6 text-3xl font-bold">
            Student Management System
          </h1>

          <p className="mb-8 text-blue-100">
            Manage students, courses and enrollments easily
            with our smart education platform.
          </p>

          <div className="space-y-4 text-sm text-blue-100">
            <p>✓ Student Management</p>
            <p>✓ Course Management</p>
            <p>✓ Secure Login System</p>
            <p>✓ Easy Enrollment Management</p>
          </div>

          <p className="mt-16 text-xs text-blue-300">
            YMBA FutureGen Technical Assignment
          </p>
        </div>

        {/* Right Side */}
        <div className="flex flex-col justify-center p-10">
          <h2 className="text-3xl font-bold text-slate-900">
            Welcome Back!
          </h2>

          <p className="mb-8 mt-2 text-slate-500">
            Please sign in to your account.
          </p>

          <form className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Email Address
              </label>

              <input
                type="email"
                placeholder="Enter your email"
                className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Password
              </label>

              <input
                type="password"
                placeholder="Enter your password"
                className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-600"
              />
            </div>

            <button
              type="button"
              className="w-full rounded-lg bg-blue-700 py-3 font-semibold text-white hover:bg-blue-800"
            >
              Sign In
            </button>
          </form>

          <p className="mt-8 text-center text-xs text-slate-400">
            © 2026 Student Management System
          </p>
        </div>
      </div>
    </main>
  );
}

