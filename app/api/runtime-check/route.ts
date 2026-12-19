// TEMPORARY: reports the Node.js version Vercel runs this function on.
// Remove before merging.
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export function GET() {
  return Response.json({ node: process.version });
}
