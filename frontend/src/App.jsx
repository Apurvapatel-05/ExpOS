import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import axios from 'axios'
import {
  LayoutDashboard, Globe2, Store, Building2, Factory, ClipboardCheck,
  FileText, MessagesSquare, Settings, Menu, Moon, Sun, Search,
  TrendingUp, Package, ShieldCheck,
  ChevronRight, Heart,
  LogOut, BarChart3
} from 'lucide-react'
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ComposedChart, Area
} from 'recharts'
import TradeAtlas from './TradeAtlas'
import './App.css'

const api = axios.create({ baseURL: import.meta.env.DEV ? 'http://localhost:8000/api' : '/api' })


function useData(url) {
  const [data,setData]=useState([])
  useEffect(()=>{api.get(url).then(r=>setData(r.data)).catch(()=>setData([]))},[url])
  return [data,setData]
}

function Logo({compact=false}) {
  return <div className="logo"><img width="36" height="36" src="/favicon.svg" alt=""/>{!compact&&<div><strong>ExpOS</strong><small>Global Trade Intelligence</small></div>}</div>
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

function Layout({children,profile,logout,unread,canReview}) {
  const location=useLocation()
  const [collapsed,setCollapsed]=useState(false)

  const nav=[
['Overview','/app',LayoutDashboard],['Global Markets','/markets',Globe2],['Marketplace','/marketplace',Store],
...(profile.role==='supplier'?[['My products','/products',Package],['Buyers','/buyers',Building2]]:profile.role==='buyer'?[['Cart & saved','/cart',Heart]]:[['Admin','/admin',Settings]]),
['Suppliers','/suppliers',Factory],['RFQs','/rfqs',FileText],['Messages ('+unread+')','/messages',MessagesSquare],['Orders','/orders',ClipboardCheck],['Profile','/profile',Settings]]
  if(canReview&&profile.role!=='admin')nav.splice(1,0,['Admin','/admin',Settings])
  return <div className={`shell ${collapsed?'collapsed':''}`}>
    <aside>
      <Link to="/" aria-label="ExpOS home" className="brand-link"><Logo compact={collapsed}/></Link>
      <nav>{nav.map(([label,path,Icon])=><Link key={path} to={path} title={label} aria-label={label} aria-current={location.pathname===path?"page":undefined} className={location.pathname===path?'active':''}><Icon size={18}/><span>{label}</span></Link>)}</nav>
      <div className="sidebar-foot"><ThemeToggle sidebar/></div>
    </aside>
    <main><header className="topbar"><button aria-label="Toggle navigation" className="icon-btn" onClick={()=>setCollapsed(!collapsed)}><Menu size={19}/></button><div className="ticker">International marketplace</div><div className="top-actions"><button aria-label="Sign out" title="Sign out" className="user-chip" onClick={logout}><span>{profile?.company?.[0]||'G'}</span><div><b>{profile?.company||'Guest'}</b><small>{profile?.role||'Demo'}</small></div><LogOut size={15}/></button></div></header><div className="content">{children}</div></main>
  </div>
}

function PageHeader({title,subtitle,action}) {
  return <div className="page-header"><div><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>
}

function Landing() {
  const {hash}=useLocation()
  useEffect(()=>{if(hash) document.getElementById(hash.slice(1))?.scrollIntoView()},[hash])
  const navigate=useNavigate()
  return <div className="landing">
    <nav className="landing-nav"><Logo/><div><Link to="/markets">Global Markets</Link><Link to="/marketplace">Marketplace</Link><Link to="/about#platform">About</Link></div><div><ThemeToggle/><Link to="/login" className="btn ghost">Sign in</Link><button className="btn primary" onClick={()=>navigate('/register')}>Get started</button></div></nav>
    <section className="hero-section"><div><span className="eyebrow">GLOBAL TRADE INTELLIGENCE</span><h1>Find demand.<br/><em>Trade globally.</em></h1><p>Track demand across 15 markets, compare suppliers and turn export opportunities into requests for quotation.</p><div className="hero-actions"><button className="btn primary" onClick={()=>navigate('/marketplace')}>Explore marketplace <ChevronRight size={17}/></button><button className="btn ghost" onClick={()=>navigate('/markets')}>Global markets</button></div><div className="trust-row"><span><ShieldCheck/> Verified businesses</span><span><Globe2/> 15 markets</span><span><BarChart3/> 24-month trends</span></div></div>
    <div className="hero-visual"><div className="globe-card"><TradeAtlas/><div className="map-stat"><small>GLOBAL TRADE VALUE &middot; DEMO</small><strong>$48.2B</strong><em>+12.4% this month</em></div></div></div></section>
    <section className="landing-stats"><div><strong>15+</strong><span>Trade markets</span></div><div><strong>3</strong><span>Trade terms</span></div><div><strong>2</strong><span>Trading roles</span></div><div><strong>24 mo</strong><span>Historical data</span></div></section>
    <section id="platform" className="landing-features"><span className="eyebrow">PLATFORM CAPABILITIES</span><h2>From market signal to business opportunity.</h2><div className="feature-grid">{[
      [Globe2,'Global Market Intelligence','Analyze demand, supply, price trends and market growth across major trade corridors.'],
      [ShieldCheck,'Verified Networks','Review business profiles and verification status.'],
      [MessagesSquare,'Private negotiations','Exchange documents and agree on quotations with trading partners.']
    ].map(([Icon,title,text])=><article key={title}><Icon/><h3>{title}</h3><p>{text}</p></article>)}</div></section>
    <footer className="landing-footer"><Logo/><Link className="auth-back" to="/admin">Admin sign in</Link><p>Connecting Global Trade with Intelligence.</p><span>© 2026 ExpOS</span></footer>
  </div>
}

function Dashboard() {
  const [analytics,setAnalytics]=useState(null)
  useEffect(()=>{api.get('/analytics').then(r=>setAnalytics(r.data)).catch(()=>{})},[])
  const countries=analytics?.countries?.slice(0,8)||[]
  const trend=Array.from({length:12},(_,i)=>({month:['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][i],import:Math.round(65+i*4+(i%3)*8),export:Math.round(58+i*3+(i%4)*5)}))
  return <><PageHeader title="Trade Overview" subtitle="Synthetic global trade intelligence · Demo data" /><div className="stats-grid"><StatCard label="Global trade value" value={`$${((analytics?.kpis?.globalTrade||4820000000)/1000000000).toFixed(1)}B`} change="+12.4%" icon={Globe2}/><StatCard label="Active RFQs" value={analytics?.kpis?.activeRFQs||20} change="+3 this week" icon={FileText} tone="blue"/><StatCard label="Product listings" value={analytics?.kpis?.products||30} change="+8.2%" icon={Package} tone="purple"/><StatCard label="Verified suppliers" value={analytics?.kpis?.verified||20} change="+5.1%" icon={ShieldCheck} tone="amber"/></div>
  <div className="grid-2"><section className="panel chart-panel"><div className="panel-head"><div><h3>Trade volume</h3><p><span className="series">Import demand</span><span className="series">Export supply</span> &middot; proxy</p></div><select aria-label="Trade volume period"><option>Last 12 months</option><option>24 months</option></select></div><ResponsiveContainer width="100%" height={260}><ComposedChart data={trend}><defs><linearGradient id="import" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="var(--brand)" stopOpacity={.28}/><stop offset="95%" stopColor="var(--brand)" stopOpacity={0}/></linearGradient></defs><CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)"/><XAxis tickMargin={8} axisLine={false} tickLine={false} dataKey="month" stroke="var(--muted)"/><YAxis width={38} axisLine={false} tickLine={false} stroke="var(--muted)"/><Tooltip contentStyle={{backgroundColor:"var(--panel)",borderColor:"var(--border)"}}/><Area strokeWidth={2.5} type="monotone" dataKey="import" stroke="var(--brand)" fill="url(#import)"/><Line dot={false} type="monotone" dataKey="export" stroke="var(--sky)" strokeDasharray="6 4" strokeWidth={2}/></ComposedChart></ResponsiveContainer></section>
  <section className="panel"><div className="panel-head"><div><h3>Market activity</h3><p>Simulated live updates</p></div><span className="live-badge">LIVE DEMO</span></div><div className="activity-list">{[
    ['UAE','New tissue paper RFQ','$84K target','just now'],['Germany','Buyer matched with supplier','92% match','2m'],['Vietnam','Export supply increased','+14.2%','5m'],['India','Basmati Rice demand spike','+9.8%','8m']
  ].map((x,i)=><div className="activity" key={i}><div className="country-badge" title={x[0]}>{['AE','DE','VN','IN'][i]}</div><div><b>{x[1]}</b><small>{x[2]}</small></div><time>{x[3]}</time></div>)}</div></section></div>
  <div className="grid-2"><section className="panel"><div className="panel-head"><div><h3>Top market demand</h3><p>Synthetic import value</p></div></div><ResponsiveContainer width="100%" height={240}><BarChart data={countries} layout="vertical"><CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)"/><XAxis type="number" stroke="var(--muted)"/><YAxis type="category" dataKey="country" width={75} stroke="var(--muted)"/><Tooltip contentStyle={{backgroundColor:"var(--panel)",borderColor:"var(--border)"}}/><Bar dataKey="demand" fill="var(--brand)" radius={[0,4,4,0]}/></BarChart></ResponsiveContainer></section><section className="panel"><div className="panel-head"><div><h3>Fastest-growing markets</h3><p>By synthetic growth rate</p></div></div><div className="market-table">{countries.sort((a,b)=>b.growth-a.growth).map((c,i)=><div key={c.country}><b>{i+1}</b><span>{c.country}</span><em>+{c.growth}%</em><div className="progress"><i style={{width:`${Math.min(100,40+c.growth*3)}%`}}/></div></div>)}</div></section></div></>
}

function Markets() {
  const [trade]=useData('/trade')
  const [product,setProduct]=useState('Premium Facial Tissue')
  const [country,setCountry]=useState('India')
  const analytics=useMemo(()=>{
    const filtered=trade.filter(t=>!country||(t.importing_country===country||t.exporting_country===country)).filter(t=>!product||t.product===product)
    const months=Array.from({length:12},(_,i)=>({month:i+1,import:filtered.filter(t=>t.month===i+1).reduce((s,t)=>s+t.import_value,0)/1000000,export:filtered.filter(t=>t.month===i+1).reduce((s,t)=>s+t.export_value,0)/1000000}))
    return months
  },[trade,product,country])
  const countries=['India','USA','China','UAE','Germany','UK','Japan','Australia','Canada','Singapore','Vietnam','Saudi Arabia','Bangladesh','France','South Korea']
  return <><PageHeader title="Global Trade Intelligence" subtitle="Demand and supply indicators · Synthetic data" action={<button className="btn primary" onClick={()=>window.location.reload()}><Search size={16}/> Refresh view</button>}/><div className="filter-bar"><label>Product<select value={product} onChange={e=>setProduct(e.target.value)}><option>Premium Facial Tissue</option><option>Virgin Kraft Paper</option><option>Basmati Rice</option><option>Solar Components</option></select></label><label>Country<select value={country} onChange={e=>setCountry(e.target.value)}>{countries.map(c=><option key={c}>{c}</option>)}</select></label></div>
  <div className="stats-grid four"><StatCard label="Import demand" value="$128.4M" change="+14.2%" icon={TrendingUp}/><StatCard label="Export supply" value="$96.8M" change="+8.7%" icon={TrendingUp} tone="blue"/><StatCard label="Indicative price" value="$2.84/kg" change="-1.3%" icon={Package} tone="purple"/><StatCard label="Growth rate" value="18.6%" change="+4.2%" icon={TrendingUp} tone="amber"/></div>
  <div className="grid-2"><section className="panel"><div className="panel-head"><div><h3>Demand vs supply</h3><p>USD millions · Indicative</p></div></div><ResponsiveContainer width="100%" height={280}><LineChart data={analytics}><CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)"/><XAxis tickMargin={8} axisLine={false} tickLine={false} dataKey="month" stroke="var(--muted)"/><YAxis width={38} axisLine={false} tickLine={false} stroke="var(--muted)"/><Tooltip contentStyle={{backgroundColor:"var(--panel)",borderColor:"var(--border)"}}/><Line dot={false} type="monotone" dataKey="import" name="Demand proxy" stroke="var(--brand)" strokeWidth={2}/><Line dot={false} type="monotone" dataKey="export" name="Supply proxy" stroke="var(--sky)" strokeDasharray="6 4" strokeWidth={2}/></LineChart></ResponsiveContainer></section><section className="panel map-panel"><div className="panel-head"><div><h3>Trade intensity map</h3><p>Select a market to refine results</p></div></div><div className="abstract-map">{countries.map((c,i)=><button title={c} key={c} className={c===country?'selected':''} onClick={()=>setCountry(c)} style={{left:`${8+(i%5)*18}%`,top:`${12+Math.floor(i/5)*24}%`}}><span>{c.slice(0,2)}</span></button>)}</div></section></div></>
}

export {Logo,ThemeToggle,Layout,PageHeader,StatCard,Dashboard,Markets,Landing}
