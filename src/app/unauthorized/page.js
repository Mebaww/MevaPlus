
import Link from 'next/link';

export default function UnauthorizedPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100 p-4">
      <h1 className="text-4xl font-bold text-red-600 mb-4">Permission Denied</h1>
      <p className="text-lg text-gray-800 text-center mb-6">
        You do not have the necessary permissions to view this page.
      </p>
      <Link href="/" className="text-blue-600 hover:underline">
        Go to Home
      </Link>
    </div>
  );
}