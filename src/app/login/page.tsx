export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <form
        method="POST"
        action="/api/auth/login"
        className="w-full max-w-sm rounded-2xl border border-white/10 bg-white/5 p-8"
      >
        <h1 className="mb-1 text-xl font-semibold">WHOOP Dashboard</h1>
        <p className="mb-6 text-sm text-white/50">Enter your password to continue.</p>
        {error && (
          <p className="mb-4 rounded-lg bg-red-500/15 px-3 py-2 text-sm text-red-300">
            Wrong password — try again.
          </p>
        )}
        <input
          type="password"
          name="password"
          autoFocus
          required
          placeholder="Password"
          className="mb-4 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2.5 outline-none focus:border-teal-400"
        />
        <button
          type="submit"
          className="w-full rounded-lg bg-teal-500 py-2.5 font-medium text-black transition hover:bg-teal-400"
        >
          Unlock
        </button>
      </form>
    </main>
  );
}
