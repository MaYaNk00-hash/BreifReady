import './globals.css'
import './arctic.css'
import './site.css'
import './workspace.css'
import './portfolio.css'
export const metadata={title:'BriefReady — agree before you build',description:'Evidence-backed project briefs and mutual scope control.'}
export default function RootLayout({children}){return <html lang="en" data-theme="arctic" suppressHydrationWarning><body>{children}</body></html>}
