import React,{useEffect,useRef} from 'react';
export default function Modal({title,onClose,busy=false,children}){
 const ref=useRef(null);
 useEffect(()=>{const el=ref.current,focus=document.activeElement,overflow=document.body.style.overflow;el.showModal();document.body.style.overflow='hidden';return()=>{el.close();document.body.style.overflow=overflow;if(focus?.isConnected)focus.focus()}},[]);
 return <dialog className="featureModal" ref={ref} aria-label={title} onCancel={e=>{e.preventDefault();if(!busy)onClose()}}><header><h2>{title}</h2><button aria-label="Close dialog" disabled={busy} onClick={onClose}>×</button></header>{children}</dialog>;
}
