import {Icon} from './ui'

export const pages={
 product:['Product','One record for the whole project','Keep the original request, the decisions that changed it and the work you delivered together.',[
  ['Review the source','Select a requirement to find the client’s original words. Uncertain details become questions. Edit the brief, deliverables and questions before saving a project.'],
  ['Resolve the open questions','Invite a client to add answers. Choose the exact answers to include in the next scope proposal. Both people review the same version.'],
  ['Handle additional work','Enter your estimate and revised date. Compare added and removed work before proposing a change. The existing agreement remains active until both people approve.'],
  ['Deliver and hand over','Define acceptance criteria, submit evidence and record corrections or acceptance. Export the project history for your records.']]],
 'use-cases':['Use cases','How people work together','A shared project connects one service provider with one client.',[
  ['Freelancers','Turn a message into a checklist and send a single invitation. Confirm price, timing and revision limits before starting delivery.'],
  ['Agency leads','Manage several engagements under one account. Assign one representative on each side of a project. Use separate projects for different clients.'],
  ['Clients','Follow your invitation, answer scope questions and review the exact version you are accepting. Ask for corrections or confirm a milestone from the delivery view.']]],
 pilot:['Pilot','Pilot availability','BriefReady is a pilot application. Public enrollment and pricing have yet to be announced.',[
  ['What you can try','On this installation you can review requests and test an agreement with a second account. Use fictional information until your operator confirms data handling.'],
  ['Before a real engagement','Confirm who operates your installation, how records are backed up and retained, and who will handle access requests. There is no checkout or payment collection.']]],
 about:['About','Why BriefReady exists','A short client message rarely covers every detail of a project. BriefReady helps both people see what is confirmed and what is still open.',[
  ['Trace decisions to their source','The original request stays alongside the editable brief. Clarifications are separate records that can be linked to a specific proposal.'],
  ['Keep the agreement current','Approvals belong to one version. A later proposal shows what would change while the previously accepted terms remain available.']]],
 contact:['Contact','Contact and support','Support depends on the operator of this installation.',[
  ['Get help with a project','For scope or delivery questions, use Clarify or Delivery in the shared project so the other participant can see your question.'],
  ['Report a problem','Include the screen name, approximate time and steps that led to the error. Leave out invitation links, passwords, client files and private project text.']]],
 help:['Help','Using BriefReady','Start with your role in the project.',[
  ['How do I start a project?','Create an account, open Brief reviewer and paste the request. Analyze it and check the source evidence. Enter a project name and choose Create project. In Overview, generate a one-use link and share it privately.'],
  ['How do I join as a client?','Open the invitation in a separate browser profile from the provider. Sign in or register, then accept the invitation. Ask for a new link if it expired or was already used.'],
  ['Why is my approval still pending?','Each participant must approve the same version. Refresh the project to check the other person’s decision. If the scope changed, compare the latest proposal before approving again.'],
  ['How do I get a copy?','Choose Export project in the workspace for the full record, or go to Account for your project index. Store downloaded files securely.']]],
 privacy:['Privacy','How this installation handles data','This page describes application behavior. The operator of your installation determines hosting, retention and access policies.',[
  ['Account and project data','BriefReady stores an account identity and session records. Creating a project saves the source request, draft outputs and subsequent decisions. The provider and the invited client can read the shared record.'],
  ['Optional analysis','The built-in reviewer runs on the application server. Where enabled, selecting Gemini analysis sends the request text to that provider. Only use it with explicit permission to share the contents.'],
  ['Copies and access','Exports include private information. Sign out all sessions from Account to revoke access on other devices. Contact the operator about deletion, backups or retention.']]],
 terms:['Terms','Pilot usage and limitations','These product notes describe the pilot. Operator-specific legal terms have not been supplied.',[
  ['Authorized use','Only enter materials you are authorized to process and share. Keep your account and invitation links private.'],
  ['Human review','Verify extracted requirements, dates and amounts before approving a proposal. A recorded decision is an application record. BriefReady does not certify signatures, collect payments or provide legal advice.'],
  ['Before relying on the service','Confirm the applicable agreement, handling of shared records and service availability directly with your operator.']]]
}

export function Brand(){return <a href="/" className="wordmark"><span><Icon name="check" size={22}/></span>BriefReady</a>}
export function SiteHeader({current,showAuth}){
 return <header className="site-header"><Brand/><nav aria-label="Website">
  {['product','use-cases','pilot','help'].map(id=><a href={'/'+id} key={id} aria-current={current===id?'page':undefined}>{pages[id][0]}</a>)}
 </nav>{showAuth?<button className="ghost" onClick={()=>showAuth()}>Sign in</button>:<a className="ghost" href="/?auth=login">Sign in</a>}</header>
}
export function SiteFooter(){return <footer className="site-footer"><Brand/><nav aria-label="Footer">{Object.entries(pages).map(([id,[name]])=><a key={id} href={'/'+id}>{name}</a>)}</nav></footer>}

export function Preview({screen,caption}){
 const src='/previews/'+screen+'.png'
 return <figure className="product-shot"><a href={src} target="_blank" rel="noreferrer"><img src={src} alt={caption+' • Open screenshot in a new tab'}/></a><figcaption>{caption} · Example project</figcaption></figure>
}
export function Landing({showAuth}){
 return <>
  <section className="site-hero">
   <div><span className="kicker">Project scope &amp; delivery</span>
    <h1>Agree on the work before it starts.</h1>
    <p>Turn a client request into a clear brief. Decide what’s included, agree on a price and track changes through delivery.</p>
    <div className="actions"><button className="primary" onClick={()=>showAuth(true)}>Create account <Icon name="arrow" size={17}/></button><a href="/demo">Try the demo</a><a href="/product">See how it works</a></div>
   </div>
   <Preview screen="overview" caption="Project overview"/>
  </section>
  <section className="site-flow"><span className="kicker">Inside BriefReady</span><h2>From first message to final handover</h2>
   <div>{[['review','Review the brief','Check each requirement against the source and ask about missing decisions.'],['link','Agree on a version','Compare changes to scope, price and dates. Each participant approves the same terms.'],['check','Accept delivery','Review milestone evidence, request corrections and record the final handover.']].map(([icon,title,body])=><article key={icon}><Icon name={icon} size={24}/><h3>{title}</h3><p>{body}</p></article>)}</div>
  </section>
  <section className="site-band"><h2>Working with a client?</h2><a href="/use-cases">Explore roles and workflows →</a></section>
 </>
}
