const headers=[
 {key:'X-Content-Type-Options',value:'nosniff'},
 {key:'X-Frame-Options',value:'DENY'},
 {key:'Referrer-Policy',value:'no-referrer'},
 {key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'},
 {key:'Content-Security-Policy',value:"default-src 'self'; script-src 'self' 'unsafe-inline'"+(process.env.NODE_ENV==='development'?" 'unsafe-eval'":"")+"; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'"},
]
// HSTS is ignored by browsers on HTTP. Always include it so runtime-only
// secure settings are not lost in a build-time snapshot.
headers.push({key:'Strict-Transport-Security',value:'max-age=31536000'})
export default {poweredByHeader:false,output:'standalone',serverExternalPackages:['pg'],async headers(){return [{source:'/:path*',headers}]}}
