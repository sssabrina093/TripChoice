import countries from 'world-atlas/countries-110m.json';
import {feature} from 'topojson-client';
const boundaries=feature(countries,countries.objects.countries);
export function offlineStyle(){
 return {version:8,sources:{world:{type:'geojson',data:boundaries,attribution:'Natural Earth'}},layers:[
 {id:'sea',type:'background',paint:{'background-color':'#a9d5ee'}},
 {id:'land',type:'fill',source:'world',paint:{'fill-color':'#ede8d7'}},
 {id:'borders',type:'line',source:'world',paint:{'line-color':'#aea996','line-width':0.8}}]};
}
