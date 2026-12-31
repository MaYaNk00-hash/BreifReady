import {notFound} from 'next/navigation'
import {pages,SiteHeader,SiteFooter,Preview} from '../components/site'
import {Contact} from '../components/contact'

export const dynamicParams=false
export const generateStaticParams=()=>Object.keys(pages).map(section=>({section}))
export async function generateMetadata({params}){
 const {section}=await params
 return {title:(pages[section]?.[0]||'Page')+' | BriefReady'}
}
export default async function Information({params}){
 const {section}=await params
 if(!Object.hasOwn(pages,section))notFound()
 const [label,title,lead,items]=pages[section]
 return <div className="site">
  <SiteHeader current={section}/>
  <main className={'reading '+section}>
   <span className="kicker">{label}</span><h1>{title}</h1><p>{lead}</p>
   {section==='contact'&&<Contact/>}
   {items.map(([heading,body],index)=><article key={heading}>
    <div><h2>{heading}</h2><p>{body}</p></div>
    {section==='product'&&<Preview screen={['review','agreement','changes','delivery'][index]} caption={heading}/>}
   </article>)}
   <a href="/">Return to BriefReady →</a>
  </main><SiteFooter/>
 </div>
}
