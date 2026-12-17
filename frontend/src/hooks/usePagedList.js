import { useEffect,useState } from 'react'
import api from '../services/api'
import { errorMessage } from '../components/WorkspaceUI.jsx'

export default function usePagedList(endpoint,key,initialFilters) {
  const [draft,setDraft]=useState(initialFilters)
  const [filters,setFilters]=useState(initialFilters)
  const [page,setPage]=useState(1)
  const [data,setData]=useState({[key]:[],total:0,page:1,per_page:20})
  const [revision,setRevision]=useState(0)
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  useEffect(()=>{
    const controller=new AbortController()
    setLoading(true);setError('')
    const params={page,per_page:20,...Object.fromEntries(Object.entries(filters).filter(([,v])=>v!=='').map(([k,v])=>[k,(k==='start_date'||k==='end_date')?v+(k==='end_date'?'T23:59:59':'T00:00:00'):v]))}
    api.get(endpoint,{params,signal:controller.signal}).then(res=>{ if(!controller.signal.aborted) setData(res.data) }).catch(err=>{if(!controller.signal.aborted) setError(errorMessage(err,`Failed to load ${key}.`))}).finally(()=>{if(!controller.signal.aborted)setLoading(false)})
    return ()=>controller.abort()
  },[endpoint,key,filters,page,revision])
  return { draft, setDraft, change:e=>setDraft(f=>({...f,[e.target.name]:e.target.value})), apply:()=>{setPage(1);setFilters({...draft})}, reset:()=>{setDraft({...initialFilters});setFilters({...initialFilters});setPage(1)}, data,page,setPage,loading,error,setError,refresh:()=>setRevision(x=>x+1) }
}
