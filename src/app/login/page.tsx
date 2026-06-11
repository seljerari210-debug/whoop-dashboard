export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <form method="POST" action="/api/auth/login" className="card w-full max-w-sm p-8">
        <h1 className="large-title mb-1">WHOOP</h1>
        <p className="mb-7 text-sm text-ios-label2">Enter your password to continue.</p>
        {error && (
          <p className="mb-4 rounded-2xl bg-ios-red/15 px-3.5 py-2.5 text-sm text-ios-red">
            Wrong password — try again.
          </p>
        )}
        <input
          type="password"
          name="password"
          autoFocus
          required
          placeholder="Password"
          className="mb-4 w-full rounded-2xl bg-ios-card2 px-4 py-3 text-white placeholder:text-ios-label3 focus:ring-2 focus:ring-ios-blue/60"
        />
        <button
          type="submit"
          className="w-full rounded-full bg-ios-blue py-3 font-semibold text-white transition active:scale-[0.98]"
        >
          Unlock
        </button>
      </form>
    </main>
  );
}
