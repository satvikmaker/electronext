import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="grid h-full place-content-center gap-3 text-center">
      <h1 className="text-lg font-semibold">Page not found</h1>
      <Link href="/" className="underline underline-offset-4">
        Back to the start
      </Link>
    </main>
  );
}
