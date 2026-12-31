'use client'
import {useEffect,useState} from 'react'
import {api} from '../services.mjs'

export function Contact(){
 const [contact,setContact]=useState()
 useEffect(()=>{api('capabilities').then(d=>setContact(d.supportEmail)).catch(()=>setContact(null))},[])
 return <div className="notice" role="status">{contact===undefined?'Checking support availability…':contact?<a href={'mailto:'+contact}>{contact}</a>:'No support address is available. Contact the person who provided access to this installation.'}</div>
}
