/** Categorias, status, RPAs e chips */
import { icon } from './dom.js';

const CATS={
  alag:    {n:'Alagamento',    o:'Emlurb',                      color:'#2563EB'},
  barreira:{n:'Barreira',      o:'Defesa Civil',                color:'#DC2626'},
  buraco:  {n:'Buraco',        o:'Emlurb',                      color:'#D97706'},
  esgoto:  {n:'Esgoto e cano', o:'Compesa',                     color:'#7C3AED'},
  lixo:    {n:'Lixo e entulho',o:'Emlurb',                      color:'#059669'},
  obra:    {n:'Obra parada',   o:'Secretaria de Infraestrutura',color:'#EA580C'}
};
const STATUS={
  sem:{n:'Sem resposta'},
  paliativo:{n:'Paliativo, voltou'},
  associacao:{n:'Com a associação'},
  vereador:{n:'Com o vereador'},
  vistoria:{n:'Vistoria feita'},
  resolvido:{n:'Resolvido'}
};
const RPA={1:'Centro',2:'Norte',3:'Noroeste',4:'Oeste',5:'Sudoeste',6:'Sul'};
const MORRO=new Set(['Alto José do Pinho','Alto José Bonifácio','Alto Santa Terezinha','Alto do Mandu','Morro da Conceição','Vasco da Gama','Nova Descoberta','Córrego do Jenipapo','Brejo da Guabiraba','Brejo de Beberibe','Dois Unidos','Linha do Tiro','Passarinho','Bomba do Hemetério','Mangabeira','Macaxeira','Guabiraba','Ibura','Cohab - Ibura de Cima','Jordão','Água Fria','Fundão','Beberibe','Dois Irmãos','Sítio dos Pintos - São Brás']);

function shape(s,size){
  size=size||16;
  const a=`width="${size}" height="${size}" viewBox="0 0 16 16" class="shape" aria-hidden="true"`;
  switch(s){
    case 'sem': return `<svg ${a}><circle cx="8" cy="8" r="6.5" style="fill:var(--err);stroke:var(--surface)" stroke-width="1.6"/></svg>`;
    case 'paliativo': return `<svg ${a}><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M13.5 2.5v2.6h-2.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    case 'associacao': return `<svg ${a}><circle cx="6" cy="5.5" r="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M2 13.5c.4-2.4 2-3.6 4-3.6s3.6 1.2 4 3.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="11.5" cy="6.2" r="1.7" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M11 10.2c1.6.2 2.8 1.3 3.2 3.3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`;
    case 'vereador': return `<svg ${a}><path d="M2.5 6.5L8 3l5.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 6.5v5.5M8 6.5v5.5M12 6.5v5.5M2.5 13h11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
    case 'vistoria': return `<svg ${a}><circle cx="7" cy="7" r="4.3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M10.2 10.2L14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
    default: return `<svg ${a}><circle cx="8" cy="8" r="7" style="fill:var(--ok)"/><path d="M4.5 8.2l2.3 2.3 4.7-4.8" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
}
const stChip=s=>`<span class="chip s-${s}">${shape(s,15)}${STATUS[s].n}</span>`;
const catChip=c=>`<span class="chip cat">${icon(c,'sm')}${CATS[c].n}</span>`;


export { CATS, STATUS, RPA, MORRO, shape, stChip, catChip };
