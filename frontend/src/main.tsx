import React,{useEffect,useState} from "react";
import {createRoot} from "react-dom/client";
import "./styles.css";

const API=import.meta.env.VITE_API_URL||"http://localhost:5000/api";

function App(){
 const [token,setToken]=useState(localStorage.getItem("token")||"");
 const [orders,setOrders]=useState<any[]>([]);
 const [email,setEmail]=useState("customer@example.com");
 const [password,setPassword]=useState("Password123!");
 const [form,setForm]=useState<any>({pickupAddress:"",dropAddress:"",pickupLat:22,pickupLng:75,dropLat:26,dropLng:75,lengthCm:20,widthCm:20,heightCm:20,actualWeightKg:2,orderType:"B2C",paymentType:"PREPAID"});
 const headers=()=>({"Content-Type":"application/json",Authorization:`Bearer ${token}`});
 async function login(){const r=await fetch(`${API}/auth/login`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});const d=await r.json();if(d.token){localStorage.setItem("token",d.token);setToken(d.token)}else alert(d.message)}
 async function load(){if(!token)return;const r=await fetch(`${API}/orders/my`,{headers:headers()});if(r.ok)setOrders(await r.json())}
 async function createOrder(){const q=await fetch(`${API}/orders/quote`,{method:"POST",headers:headers(),body:JSON.stringify(form)});const quote=await q.json();if(!q.ok)return alert(quote.message);if(confirm(`Charge: ₹${quote.charge}\nBillable weight: ${quote.billableKg} kg\nConfirm order?`)){const r=await fetch(`${API}/orders`,{method:"POST",headers:headers(),body:JSON.stringify(form)});if(r.ok){alert("Order created");load()}else alert((await r.json()).message)}}
 useEffect(()=>{load()},[token]);
 if(!token)return <main className="card"><h1>Last-Mile Delivery Tracker</h1><p>Customer login</p><input placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)}/><input placeholder="Password" type="password" value={password} onChange={e=>setPassword(e.target.value)}/><button onClick={login}>Login</button><small>Demo: customer@example.com / Password123!</small></main>;
 return <main><header><h1>Delivery Dashboard</h1><button onClick={()=>{localStorage.removeItem("token");setToken("")}}>Logout</button></header>
 <section className="card"><h2>Create Order</h2><div className="grid">{Object.keys(form).map(k=><label key={k}>{k}<input value={form[k]} onChange={e=>setForm({...form,[k]:["pickupLat","pickupLng","dropLat","dropLng","lengthCm","widthCm","heightCm","actualWeightKg"].includes(k)?Number(e.target.value):e.target.value})}/></label>)}</div><button onClick={createOrder}>Calculate & Create</button></section>
 <section className="card"><h2>My Orders</h2>{orders.map(o=><article key={o.id}><b>{o.id}</b> — {o.status} — ₹{o.charge}<div>{o.tracking?.map((t:any)=><span className="event" key={t.id}>{t.status} · {new Date(t.createdAt).toLocaleString()}</span>)}</div></article>)}</section>
 </main>
}
createRoot(document.getElementById("root")!).render(<App/>);
