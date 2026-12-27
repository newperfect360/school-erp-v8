// Shows the reviewed Marathi text of plain screen labels. Values, ids and saved records are never changed.
import {jsx as j,jsxs as js,Fragment} from 'react/jsx-runtime';
import {uiText} from '../marathiUi';
function local(type,props){
 if(!props||(typeof type!=='string'&&type!==Fragment)||type==='code'||type==='pre'||type==='style'||props.lang==='en')return props;
 const kids=props.children,next=typeof kids==='string'?uiText(kids):Array.isArray(kids)&&kids.some(k=>typeof k==='string'&&uiText(k)!==k)?kids.map(uiText):kids;
 const extra={};
 for(const name of ['placeholder','title'])if(typeof props[name]==='string'&&uiText(props[name])!==props[name])extra[name]=uiText(props[name]);
 if(next===kids&&!Object.keys(extra).length)return props;
 // An option without a value uses its text as the value, so the original text is kept as the value.
 if(type==='option'&&props.value===undefined)extra.value=Array.isArray(kids)?kids.join(''):kids;
 return {...props,...extra,children:next};
}
export const jsx=(type,props,key)=>j(type,local(type,props),key),jsxs=(type,props,key)=>js(type,local(type,props),key);
export {Fragment};
