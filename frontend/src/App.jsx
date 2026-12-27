import { useEffect, useMemo, useState } from 'react'
import { Routes, Route, Link, useNavigate, useParams, Navigate, useLocation } from 'react-router-dom'
import axios from 'axios'
import {
  LayoutDashboard, Globe2, Store, Building2, Factory, ClipboardCheck,
  FileText, MessagesSquare, Bot, Settings, Menu, Moon, Sun, Search,
  TrendingUp, TrendingDown, Package, ShieldCheck, MapPin, Bell,
  ChevronRight, Plus, Send, Heart, CheckCircle2, XCircle, Eye,
  EyeOff, LogOut, ArrowUpRight, BarChart3
} from 'lucide-react'
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area
} from 'recharts'
import './App.css'

const api = axios.create({ baseURL: 'http://localhost:8000/api' })
const COLORS = ['var(--teal)','var(--blue)','#8b7cf6','#f2b84b','#ef6f6c']

function useData(url) {
  const [data,setData]=useState([])
  useEffect(()=>{api.get(url).then(r=>setData(r.data)).catch(()=>setData([]))},[url])
  return [data,setData]
}

function Logo({compact=false}) {
  return <div className="logo"><div className="logo-mark">E<span>⌁</span></div>{!compact&&<div><strong>ExpOS</strong><small>Global Trade Intelligence</small></div>}</div>
}

function StatCard({label,value,change,icon:Icon,tone='teal'}) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}>{Icon&&<Icon size={18}/>}</div><div><span>{label}</span><strong>{value}</strong>{change&&<em className={change.startsWith('-')?'negative':'positive'}>{change}</em>}</div></div>
}

function ThemeToggle({sidebar=false}) {
  const [dark,setDark]=useState(()=>document.documentElement.dataset.theme !== 'light')
  const label=dark ? 'Light mode' : 'Dark mode'
  function toggleTheme() {
    const theme=dark ? 'light' : 'dark'
    document.documentElement.dataset.theme=theme
    localStorage.setItem('expos-theme',theme)
    setDark(!dark)
  }
  return <button type="button" className="theme-toggle" title={label} aria-label={'Switch to '+label} onClick={toggleTheme}>
    {dark ? <Sun size={17}/> : <Moon size={17}/>}
    {sidebar && <span>{label}</span>}
  </button>
}

function Layout({children}) {
  const location=useLocation()
  const [collapsed,setCollapsed]=useState(false)

  const [profile,setProfile]=useState(()=>JSON.parse(localStorage.getItem('expos-user')||'null'))
  const navigate=useNavigate()

  const logout=()=>{localStorage.removeItem('expos-token');localStorage.removeItem('expos-user');setProfile(null);navigate('/login')}
  const nav=[
    ['Overview','/app',LayoutDashboard],['Global Markets','/markets',Globe2],['Marketplace','/marketplace',Store],
    ['Buyer Directory','/buyers',Building2],['Supplier Directory','/suppliers',Factory],['RFQs','/rfqs',FileText],
    ['Messages','/messages',MessagesSquare],['ExpOS AI','/ai',Bot]
  ]
  if(profile?.role==='Administrator') nav.splice(1,0,['Admin Console','/admin',Settings])
  return <div className={`shell ${collapsed?'collapsed':''}`}>
    <aside>
      <Link to="/" className="brand-link"><Logo compact={collapsed}/></Link>
      <nav>{nav.map(([label,path,Icon])=><Link key={path} to={path} className={location.pathname===path?'active':''}><Icon size={18}/><span>{label}</span></Link>)}</nav>
      <div className="sidebar-foot"><ThemeToggle sidebar/></div>
    </aside>
    <main><header className="topbar"><button className="icon-btn" onClick={()=>setCollapsed(!collapsed)}><Menu size={19}/></button><div className="ticker"><span className="live-dot"/> Demo activity <b>Paper demand ↑ 8.4%</b><b>UAE packaging +12.1%</b></div><div className="top-actions"><button className="icon-btn"><Bell size={18}/><i/></button><button className="user-chip" onClick={logout}><span>{profile?.name?.[0]||'G'}</span><div><b>{profile?.name||'Guest'}</b><small>{profile?.role||'Demo'}</small></div><LogOut size={15}/></button></div></header><div className="content">{children}</div></main>
  </div>
}

function PageHeader({title,subtitle,action}) {
  return <div className="page-header"><div><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>
}

function Landing() {
  const navigate=useNavigate()
  return <div className="landing">
    <nav className="landing-nav"><Logo/><div><Link to="/markets">Global Markets</Link><Link to="/marketplace">Marketplace</Link><Link to="/about">About</Link></div><div><ThemeToggle/><Link to="/login" className="btn ghost">Sign in</Link><button className="btn primary" onClick={()=>navigate('/register')}>Get started</button></div></nav>
    <section className="hero-section"><div><span className="eyebrow">AI-POWERED GLOBAL TRADE</span><h1>Make every trade<br/><em>decision intelligent.</em></h1><p>Discover verified buyers and suppliers, analyze global demand, and identify export opportunities with one connected trade intelligence platform.</p><div className="hero-actions"><button className="btn primary" onClick={()=>navigate('/marketplace')}>Explore Marketplace <ChevronRight size={17}/></button><button className="btn ghost" onClick={()=>navigate('/markets')}>Explore Global Markets</button></div><div className="trust-row"><span><ShieldCheck/> Verified businesses</span><span><Globe2/> 15 markets</span><span><BarChart3/> 24-month trends</span></div></div>
    <div className="hero-visual"><div className="globe-card"><div className="globe-grid"/><div className="trade-orbit orbit-one"/><div className="trade-orbit orbit-two"/><span className="node n1"/><span className="node n2"/><span className="node n3"/><span className="node n4"/><div className="map-stat"><small>GLOBAL TRADE VALUE</small><strong>$48.2B</strong><em>+12.4% this month</em></div></div></div></section>
    <section className="landing-stats"><div><strong>15+</strong><span>Trade markets</span></div><div><strong>30</strong><span>Verified profiles</span></div><div><strong>20</strong><span>Trade categories</span></div><div><strong>24 mo</strong><span>Historical data</span></div></section>
    <section className="landing-features"><span className="eyebrow">PLATFORM CAPABILITIES</span><h2>From market signal to business opportunity.</h2><div className="feature-grid">{[
      [Globe2,'Global Market Intelligence','Analyze demand, supply, price trends and market growth across major trade corridors.'],
      [ShieldCheck,'Verified Networks','Connect with clearly labeled, simulated verified buyers and suppliers.'],
      [Bot,'ExpOS AI','Turn market data into practical sourcing and export recommendations.']
    ].map(([Icon,title,text])=><article key={title}><Icon/><h3>{title}</h3><p>{text}</p></article>)}</div></section>
    <footer className="landing-footer"><Logo/><p>Connecting Global Trade with Intelligence.</p><span>© 2026 ExpOS Demo Environment</span></footer>
  </div>
}

function Dashboard() {
  const [analytics,setAnalytics]=useState(null)
  useEffect(()=>{api.get('/analytics').then(r=>setAnalytics(r.data)).catch(()=>{})},[])
  const countries=analytics?.countries?.slice(0,8)||[]
  const trend=Array.from({length:12},(_,i)=>({month:['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][i],import:Math.round(65+i*4+(i%3)*8),export:Math.round(58+i*3+(i%4)*5)}))
  return <><PageHeader title="Trade Overview" subtitle="Synthetic global trade intelligence · Demo data" action={<button className="btn primary"><Plus size={16}/> Create RFQ</button>}/><div className="stats-grid"><StatCard label="Global trade value" value={`$${((analytics?.kpis?.globalTrade||4820000000)/1000000000).toFixed(1)}B`} change="+12.4%" icon={Globe2}/><StatCard label="Active RFQs" value={analytics?.kpis?.activeRFQs||20} change="+3 this week" icon={FileText} tone="blue"/><StatCard label="Product listings" value={analytics?.kpis?.products||30} change="+8.2%" icon={Package} tone="purple"/><StatCard label="Verified suppliers" value={analytics?.kpis?.verified||20} change="+5.1%" icon={ShieldCheck} tone="amber"/></div>
  <div className="grid-2"><section className="panel chart-panel"><div className="panel-head"><div><h3>Trade volume</h3><p>Import demand & export supply proxy</p></div><select><option>Last 12 months</option><option>24 months</option></select></div><ResponsiveContainer width="100%" height={260}><AreaChart data={trend}><defs><linearGradient id="import" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="var(--teal)" stopOpacity={.28}/><stop offset="95%" stopColor="var(--teal)" stopOpacity={0}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke="var(--border)"/><XAxis dataKey="month" stroke="var(--muted)"/><YAxis stroke="var(--muted)"/><Tooltip contentStyle={{backgroundColor:"var(--panel)",borderColor:"var(--border)"}}/><Area type="monotone" dataKey="import" stroke="var(--teal)" fill="url(#import)"/><Line type="monotone" dataKey="export" stroke="var(--blue)" strokeWidth={2}/></AreaChart></ResponsiveContainer></section>
  <section className="panel"><div className="panel-head"><div><h3>Market activity</h3><p>Simulated live updates</p></div><span className="live-badge">LIVE DEMO</span></div><div className="activity-list">{[
    ['UAE','New tissue paper RFQ','$84K target','just now'],['Germany','Buyer matched with supplier','92% match','2m'],['Vietnam','Export supply increased','+14.2%','5m'],['India','Basmati Rice demand spike','+9.8%','8m']
  ].map((x,i)=><div className="activity" key={i}><div className="country-badge">{x[0].slice(0,2)}</div><div><b>{x[1]}</b><small>{x[2]}</small></div><time>{x[3]}</time></div>)}</div></section></div>
  <div className="grid-2"><section className="panel"><div className="panel-head"><div><h3>Top market demand</h3><p>Synthetic import value</p></div></div><ResponsiveContainer width="100%" height={240}><BarChart data={countries} layout="vertical"><CartesianGrid strokeDasharray="3 3" stroke="var(--border)"/><XAxis type="number" stroke="var(--muted)"/><YAxis type="category" dataKey="country" width={75} stroke="var(--muted)"/><Tooltip contentStyle={{backgroundColor:"var(--panel)",borderColor:"var(--border)"}}/><Bar dataKey="demand" fill="var(--teal)" radius={[0,4,4,0]}/></BarChart></ResponsiveContainer></section><section className="panel"><div className="panel-head"><div><h3>Fastest-growing markets</h3><p>By synthetic growth rate</p></div></div><div className="market-table">{countries.sort((a,b)=>b.growth-a.growth).map((c,i)=><div key={c.country}><b>{i+1}</b><span>{c.country}</span><em>+{c.growth}%</em><div className="progress"><i style={{width:`${Math.min(100,40+c.growth*3)}%`}}/></div></div>)}</div></section></div></>
}

function Markets() {
  const [trade,setTrade]=useData('/trade')
  const [product,setProduct]=useState('Premium Facial Tissue')
  const [country,setCountry]=useState('India')
  const analytics=useMemo(()=>{
    const filtered=trade.filter(t=>!country||(t.importing_country===country||t.exporting_country===country)).filter(t=>!product||t.product===product)
    const months=Array.from({length:12},(_,i)=>({month:i+1,import:filtered.filter(t=>t.month===i+1).reduce((s,t)=>s+t.import_value,0)/1000000,export:filtered.filter(t=>t.month===i+1).reduce((s,t)=>s+t.export_value,0)/1000000}))
    return months
  },[trade,product,country])
  const countries=['India','USA','China','UAE','Germany','UK','Japan','Australia','Canada','Singapore','Vietnam','Saudi Arabia','Bangladesh','France','South Korea']
  return <><PageHeader title="Global Trade Intelligence" subtitle="Demand and supply indicators · Synthetic data" action={<button className="btn primary" onClick={()=>window.location.reload()}><Search size={16}/> Refresh view</button>}/><div className="filter-bar"><label>Product<select value={product} onChange={e=>setProduct(e.target.value)}><option>Premium Facial Tissue</option><option>Virgin Kraft Paper</option><option>Basmati Rice</option><option>Solar Components</option></select></label><label>Country<select value={country} onChange={e=>setCountry(e.target.value)}>{countries.map(c=><option key={c}>{c}</option>)}</select></label><label>Year<select><option>2026</option><option>2025</option><option>2024</option></select></label></div>
  <div className="stats-grid four"><StatCard label="Import demand" value="$128.4M" change="+14.2%" icon={TrendingUp}/><StatCard label="Export supply" value="$96.8M" change="+8.7%" icon={TrendingUp} tone="blue"/><StatCard label="Indicative price" value="$2.84/kg" change="-1.3%" icon={Package} tone="purple"/><StatCard label="Growth rate" value="18.6%" change="+4.2%" icon={TrendingUp} tone="amber"/></div>
  <div className="grid-2"><section className="panel"><div className="panel-head"><div><h3>Demand vs supply</h3><p>USD millions · Indicative</p></div></div><ResponsiveContainer width="100%" height={280}><LineChart data={analytics}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)"/><XAxis dataKey="month" stroke="var(--muted)"/><YAxis stroke="var(--muted)"/><Tooltip contentStyle={{backgroundColor:"var(--panel)",borderColor:"var(--border)"}}/><Line type="monotone" dataKey="import" name="Demand proxy" stroke="var(--teal)" strokeWidth={2}/><Line type="monotone" dataKey="export" name="Supply proxy" stroke="var(--blue)" strokeWidth={2}/></LineChart></ResponsiveContainer></section><section className="panel map-panel"><div className="panel-head"><div><h3>Trade intensity map</h3><p>Select a market to refine results</p></div></div><div className="abstract-map">{countries.map((c,i)=><button title={c} key={c} className={c===country?'selected':''} onClick={()=>setCountry(c)} style={{left:`${8+(i%5)*18}%`,top:`${12+Math.floor(i/5)*24}%`}}><span>{c.slice(0,2)}</span></button>)}</div></section></div></>
}

function Marketplace() {
  const [products,setProducts]=useData('/products')
  const [search,setSearch]=useState('')
  const [category,setCategory]=useState('')
  const [saved,setSaved]=useState([])
  useEffect(()=>{api.get('/products',{params:{search,category}}).then(r=>setProducts(r.data)).catch(()=>{})},[search,category,setProducts])
  const cats=['','Tissue & Paper','Textiles','Agriculture','Chemicals','Electronics','Machinery','Packaging','Construction']
  return <><PageHeader title="Global Marketplace" subtitle="Verified suppliers and export-ready products" action={<button className="btn primary"><Plus size={16}/> Add listing</button>}/><div className="filter-bar"><label className="search-label"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search products or suppliers"/></label><label>Category<select value={category} onChange={e=>setCategory(e.target.value)}>{cats.map(c=><option value={c} key={c}>{c||'All categories'}</option>)}</select></label><label>Verification<select><option>All suppliers</option><option>Verified</option></select></label></div><div className="product-grid">{products.map(p=><article className="product-card" key={p.id}><div className="product-image"><span>{p.category.slice(0,2).toUpperCase()}{p.category}</span><button className={saved.includes(p.id)?'saved':''} onClick={()=>setSaved(s=>s.includes(p.id)?s.filter(x=>x!==p.id):[...s,p.id])}><Heart size={16} fill={saved.includes(p.id)?'currentColor':'none'}/></button></div><div className="product-body"><div className="product-meta"><span>{p.hs_code}</span><em><ShieldCheck size={12}/>{p.verification}</em></div><h3>{p.name}</h3><p className="supplier"><Building2 size={14}/>{p.supplier} · {p.country}</p><div className="product-price"><div><small>Indicative price</small><strong>${p.price} <span>{p.currency}</span></strong></div><div><small>MOQ</small><strong>{p.moq}</strong></div></div><p className="spec">{p.capacity} · {p.lead_time}</p><div className="card-actions"><button className="btn primary" onClick={()=>alert(`RFQ request started for ${p.name}`)}>Request quote</button><button className="btn ghost" onClick={()=>alert(`Demo message sent to ${p.supplier}`)}>Contact</button></div></div></article>)}</div></>
}

function Buyers() { const [buyers]=useData('/buyers'); return <><PageHeader title="Verified Buyer Directory" subtitle="Fictional buyers · credibility scores are simulated"/><div className="directory-grid">{buyers.map(b=><article className="directory-card" key={b.id}><div className="avatar">{b.company[0]}</div><div className="verified"><ShieldCheck size={14}/>{b.verification}</div><h3>{b.company}</h3><p><MapPin size={14}/>{b.country}</p><div className="directory-detail"><span>Requires</span><b>{b.required_product}</b></div><div className="score-row"><span>Credibility score</span><strong>{b.score}/100</strong></div><div className="progress"><i style={{width:`${b.score}%`}}/></div><button className="btn ghost">Request connection</button></article>)}</div></>}
function Suppliers() { const [suppliers]=useData('/suppliers'); return <><PageHeader title="Verified Supplier Directory" subtitle="Fictional suppliers · data is for demonstration"/><div className="table-panel"><table><thead><tr><th>Company</th><th>Country</th><th>Category</th><th>Capacity</th><th>Experience</th><th>Score</th><th>Status</th><th/></tr></thead><tbody>{suppliers.map(s=><tr key={s.id}><td><b>{s.company}</b></td><td>{s.country}</td><td>{s.category}</td><td>{s.capacity}</td><td>{s.experience} years</td><td><strong className="score">{s.score}</strong></td><td><span className={`status ${s.verification==='Verified'?'green':'amber'}`}>{s.verification}</span></td><td><button className="icon-btn"><ArrowUpRight size={16}/></button></td></tr>)}</tbody></table></div></>}

function RFQs() {
  const [rfqs,setRfqs]=useData('/rfqs')
  const [quotations,setQuotations]=useState([])
  const [show,setShow]=useState(false)
  const [form,setForm]=useState({product:'Premium Facial Tissue',quantity:1000,unit:'units',target_price:2.5,destination:'UAE',timeline:'30 days'})
  const create=async()=>{await api.post('/rfqs',form);setRfqs(await (await api.get('/rfqs')).data);setShow(false)}
  useEffect(()=>{api.get('/quotations').then(r=>setQuotations(r.data)).catch(()=>{})},[])
  return <><PageHeader title="RFQ Workspace" subtitle="Create requirements and compare supplier quotations" action={<button className="btn primary" onClick={()=>setShow(true)}><Plus size={16}/> Create RFQ</button>}/>{show&&<section className="panel form-panel"><h3>New request for quotation</h3><div className="form-grid">{[['product','Product'],['quantity','Quantity'],['unit','Unit'],['target_price','Target price'],['destination','Destination'],['timeline','Delivery timeline']].map(([k,l])=><label key={k}>{l}<input type={k==='quantity'||k==='target_price'?'number':'text'} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}</div><div className="card-actions"><button className="btn primary" onClick={create}>Publish RFQ</button><button className="btn ghost" onClick={()=>setShow(false)}>Cancel</button></div></section>}<div className="table-panel"><table><thead><tr><th>RFQ</th><th>Product</th><th>Quantity</th><th>Target price</th><th>Destination</th><th>Timeline</th><th>Status</th></tr></thead><tbody>{rfqs.map(r=><tr key={r.id}><td>RFQ-{String(r.id).padStart(4,'0')}</td><td><b>{r.product}</b></td><td>{r.quantity} {r.unit}</td><td>${r.target_price}</td><td>{r.destination}</td><td>{r.timeline}</td><td><span className={`status ${r.status==='Open'?'green':'amber'}`}>{r.status}</span></td></tr>)}</tbody></table></div><section className="panel quotation-panel"><div className="panel-head"><div><h3>Quotation comparison</h3><p>{quotations.length} supplier responses</p></div></div><table><thead><tr><th>Supplier</th><th>Price</th><th>Quantity</th><th>Delivery</th><th>Validity</th><th>Decision</th></tr></thead><tbody>{quotations.slice(0,8).map(q=><tr key={q.id}><td><b>{q.supplier}</b></td><td>${q.price} {q.currency}</td><td>{q.quantity}</td><td>{q.delivery}</td><td>30 days</td><td><button className="mini accept"><CheckCircle2 size={14}/> Accept</button></td></tr>)}</tbody></table></section></>
}

function Messages() {
  const [messages,setMessages]=useData('/messages')
  const [text,setText]=useState('')
  const conversation='Apex Retail GmbH · Evergreen Exports'
  const send=async()=>{if(!text.trim())return;await api.post('/messages',{conversation,sender:'Apex Retail GmbH',text});setMessages(await (await api.get('/messages')).data);setText('')}
  return <><PageHeader title="Messages" subtitle="Buyer–supplier communications"/><div className="chat-layout"><aside className="chat-list"><div className="chat-search"><Search size={15}/><input placeholder="Search conversations"/></div>{['Evergreen Exports','Gulf Paper Trading','Bangkok Textiles','Apex Chemicals'].map((n,i)=><button className={i===0?'active':''} key={n}><div className="avatar">{n[0]}</div><div><b>{n}</b><small>{i===0?'Sample conversation available':'No new messages'}</small></div>{i===0&&<em>2</em>}</button>)}</aside><section className="chat-window"><div className="chat-head"><div className="avatar">E</div><div><b>Evergreen Exports</b><small>Verified supplier · Online</small></div></div><div className="chat-body">{messages.map(m=><div className={`bubble ${m.sender.includes('Apex')?'sent':'received'}`} key={m.id}><p>{m.text}</p><time>{m.created_at}</time></div>)}</div><div className="suggestions"><button onClick={()=>setText('Could you offer a 5% volume discount?')}>5% volume discount</button><button onClick={()=>setText('Can you confirm the Incoterms and delivery schedule?')}>Confirm delivery terms</button></div><div className="chat-input"><input value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>e.key==='Enter'&&send()} placeholder="Write a message..."/><button onClick={send}><Send size={17}/></button></div></section></div></>
}

function AI() {
  const [input,setInput]=useState('')
  const [messages,setMessages]=useState([{role:'ai',text:'Hello, I’m ExpOS AI. Ask me about export opportunities, market demand, suppliers, buyers, quotations, or Incoterms.'}])
  const send=async(prompt)=>{const text=prompt||input;if(!text.trim())return;setMessages(m=>[...m,{role:'user',text}]);setInput('');const r=await api.post('/ai',{message:text});setMessages(m=>[...m,{role:'ai',text:r.data.answer,mode:r.data.mode}])}
  return <><PageHeader title="ExpOS AI" subtitle="Simulated trade assistant · Powered by local demo data"/><div className="ai-layout"><aside className="ai-side"><h3>Suggested prompts</h3>{['Which country has the highest demand for tissue paper?','Where should an Indian tissue paper manufacturer export?','Find suitable suppliers for a buyer in Germany.','Compare these three supplier quotations.','Which products are growing in the UAE?'].map(p=><button key={p} onClick={()=>send(p)}>{p}</button>)}</aside><section className="ai-chat"><div className="ai-messages">{messages.map((m,i)=><div className={`ai-message ${m.role}`} key={i}><div className="avatar">{m.role==='ai'?'AI':'Y'}</div><div><b>{m.role==='ai'?'ExpOS AI':'You'} {m.mode&&<span>{m.mode}</span>}</b><p>{m.text}</p></div></div>)}</div><div className="ai-input"><input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==='Enter'&&send()} placeholder="Ask about markets, products or trade..."/><button onClick={()=>send()}><Send size={18}/></button></div></section></div></>
}

function Admin() {
  const [stats,setStats]=useState({})
  const [verifications,setVerifications]=useData('/verifications')
  useEffect(()=>{api.get('/admin/stats').then(r=>setStats(r.data)).catch(()=>{})},[])
  const decide=async(id,status)=>{await api.patch(`/verifications/${id}`,{status});setVerifications(await (await api.get('/verifications')).data)}
  return <><PageHeader title="Administrator Console" subtitle="Platform operations and KYB review"/><div className="stats-grid"><StatCard label="Registered users" value={stats.users||3} icon={Building2}/><StatCard label="Buyer accounts" value={stats.buyers||1} icon={Building2} tone="blue"/><StatCard label="Supplier accounts" value={stats.suppliers||1} icon={Factory} tone="purple"/><StatCard label="Pending reviews" value={stats.pending||3} icon={ClipboardCheck} tone="amber"/></div><section className="panel"><div className="panel-head"><div><h3>Verification applications</h3><p>Simulated KYB workflow</p></div></div><table><thead><tr><th>Business</th><th>Country</th><th>Registration</th><th>Status</th><th>Actions</th></tr></thead><tbody>{verifications.map(v=><tr key={v.id}><td><b>{v.company}</b></td><td>{v.country}</td><td>{v.registration}</td><td><span className={`status ${v.status==='Verified'?'green':v.status==='Rejected'?'red':'amber'}`}>{v.status}</span></td><td><div className="table-actions"><button className="mini accept" onClick={()=>decide(v.id,'Verified')}><CheckCircle2 size={14}/> Approve</button><button className="mini reject" onClick={()=>decide(v.id,'Rejected')}><XCircle size={14}/> Reject</button></div></td></tr>)}</tbody></table></section></>
}

function Login({register=false}) {
  const [role,setRole]=useState('Buyer')
  const [show,setShow]=useState(false)
  const [email,setEmail]=useState(register?'':'buyer@expos.demo')
  const [password,setPassword]=useState(register?'':'buyer123')
  const [name,setName]=useState('')
  const [company,setCompany]=useState('')
  const navigate=useNavigate()
  const submit=async(e)=>{e.preventDefault();try{const r=register?await api.post('/auth/register',{name,email,password,role,company}):await api.post('/auth/login',{email,password});if(register){navigate('/login');return}localStorage.setItem('expos-token',r.data.token);localStorage.setItem('expos-user',JSON.stringify(r.data.user));navigate('/app')}catch(err){alert(err.response?.data?.detail||'Login failed')}}
  const demo=(r)=>{const creds={Buyer:['buyer@expos.demo','buyer123'],Supplier:['supplier@expos.demo','supplier123'],Administrator:['admin@expos.demo','admin123']}[r];setEmail(creds[0]);setPassword(creds[1]);setRole(r)}
  return <div className="auth-page"><div className="auth-brand"><Link to="/"><Logo/></Link><div><h2>Global trade,<br/>made intelligent.</h2><p>Secure access to the ExpOS investor demo.</p></div><span className="demo-badge">DEMO ENVIRONMENT</span></div><div className="auth-form-wrap"><form className="auth-form" onSubmit={submit}><ThemeToggle/><Link to="/" className="auth-back">← Back to ExpOS</Link><h1>{register?'Create account':'Welcome back'}</h1><p>{register?'Join the synthetic trade intelligence network.':'Sign in to your ExpOS workspace.'}</p>{register&&<><label>Name<input value={name} onChange={e=>setName(e.target.value)} required/></label><label>Company<input value={company} onChange={e=>setCompany(e.target.value)} required/></label></>}<label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Password<div className="password-input"><input type={show?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} required/><button type="button" onClick={()=>setShow(!show)}>{show?<EyeOff size={16}/>:<Eye size={16}/>}</button></div></label>{register&&<label>Role<select value={role} onChange={e=>setRole(e.target.value)}><option>Buyer</option><option>Supplier</option><option>Administrator</option></select></label>}<button className="btn primary auth-submit" type="submit">{register?'Create account':'Sign in'}</button><div className="auth-switch">{register?'Already have an account?':'New to ExpOS?'} <Link to={register?'login':'register'}>{register?'Sign in':'Create account'}</Link></div>{!register&&<div className="demo-logins"><span>Investor one-click demo</span><div><button type="button" onClick={()=>demo('Buyer')}>Buyer</button><button type="button" onClick={()=>demo('Supplier')}>Supplier</button><button type="button" onClick={()=>demo('Administrator')}>Admin</button></div></div>}</form></div></div>
}

function Protected({children}) {
  return localStorage.getItem('expos-token')?children:<Navigate to="/login"/>
}

export default function App() {
  return <Routes><Route path="/" element={<Landing/>}/><Route path="/login" element={<Login/>}/><Route path="/register" element={<Login register/>}/><Route path="/app" element={<Protected><Layout><Dashboard/></Layout></Protected>}/><Route path="/markets" element={<Protected><Layout><Markets/></Layout></Protected>}/><Route path="/marketplace" element={<Protected><Layout><Marketplace/></Layout></Protected>}/><Route path="/buyers" element={<Protected><Layout><Buyers/></Layout></Protected>}/><Route path="/suppliers" element={<Protected><Layout><Suppliers/></Layout></Protected>}/><Route path="/rfqs" element={<Protected><Layout><RFQs/></Layout></Protected>}/><Route path="/messages" element={<Protected><Layout><Messages/></Layout></Protected>}/><Route path="/ai" element={<Protected><Layout><AI/></Layout></Protected>}/><Route path="/admin" element={<Protected><Layout><Admin/></Layout></Protected>}/><Route path="/about" element={<Landing/>}/></Routes>
}
