
import React,{useState} from 'react';
import {places} from './data';
import './board.css';
const palettes=[['#d7dfc1','#789178'],['#eecab3','#ad7667'],['#c4dfe2','#68929c']];
function Art({p,variant=0}){
 const i=places.indexOf(p),[paper,ink]=palettes[i];
 return <div className={'art style'+variant} style={{'--paper':paper,'--ink':ink}}><img alt={p.name+"实景"} src={p.image}/><small>TRIPCHOICE　/　HK 0{i+1}</small><label>{p.name}　 ·　 {p.district}</label></div>
}
export default function Board({shown,category,setCategory,data,setData,toggleSave,addSelect}){
 const [pick,select]=useState('park'),[variant,v]=useState(0);
 const p=shown.find(x=>x.id===pick)||shown[0];
 const tiles=Array.from({length:3},(_,style)=>shown.map(place=>({place,style}))).flat().filter(x=>x.place!==p||x.style!==variant);
 return <section className="board"><div className="chips">{['全部','景点','博物馆','公园'].map(n=><button key={n} aria-pressed={category===n} onClick={()=>setCategory(n)}>{n}</button>)}</div>{!p?<p>没有找到地点，试试其他地区或分类。</p>:<div className="spread"><article className="feature" key={p.id+variant}><Art p={p} variant={variant}/><section className="detail"><div className="actions"><span>旅行手记</span><button onClick={()=>toggleSave(p.id)}>{data.saved.includes(p.id)?'已收藏 ✓':'收藏'}</button></div><small>HONG KONG　/　城市漫游</small><h1>{p.name}</h1><p>{p.district} · {p.category}</p><p>{p.description}</p><a className="muted" href={p.photoSource} target="_blank" rel="noreferrer">摄影：{p.credit} ↗</a>{addSelect(p)}<label>我的旅行笔记<input aria-label="旅行笔记" placeholder="记下想去的理由…" value={data.notes[p.id]||''} onChange={e=>setData({...data,notes:{...data.notes,[p.id]:e.target.value}})}/></label></section></article><div className="pins">{tiles.map(({place,style})=><button aria-label={'查看'+place.name+'旅行海报'} key={place.id+style} onClick={()=>{select(place.id);v(style);window.scrollTo({top:0,behavior:'smooth'})}}><Art p={place} variant={style}/></button>)}</div></div>}</section>
}

