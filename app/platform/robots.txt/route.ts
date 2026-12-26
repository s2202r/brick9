export const GET = () => new Response('User-agent: *\nDisallow: /admin\nDisallow: /onboarding\n', { headers: { 'Content-Type': 'text/plain' } })
