import type { NextConfig } from 'next'

const config: NextConfig = {
  poweredByHeader: false,
  // The share picture reads its letters from disk.
  outputFileTracingIncludes: { '/t/[site]/og/[what]': ['./assets/*.ttf'] },
  devIndicators: false,
  // Photos are made smaller on the phone first. Vercel refuses request bodies over 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: '4.3mb' } },
  // Lets a phone on the same Wi-Fi, or a *.localhost tenant host, use the dev server.
  allowedDevOrigins: ['*.localhost', ...(process.env.DEV_ORIGINS?.split(',').filter(Boolean) ?? [])],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
        ],
      },
    ]
  },
}

export default config
