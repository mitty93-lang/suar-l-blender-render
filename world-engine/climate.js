// Continuous, bounded winter simulation. No network or additional textures.
export function winterClimate(seed=Date.now()) {
 let n=seed>>>0; const random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
 const state={temperature:-6,humidity:.72,wind:.18,direction:.4,cloud:.25,precip:.45,drift:.08};
 let target={...state},elapsed=0,interval=12,mode='auto',front=0;
 const profiles={calm:[-8,.45,.08,.12,.05],snow:[-5,.85,.25,.65,.85],blizzard:[-12,.95,.95,.95,1],sleet:[.3,.9,.5,.85,.8],rain:[3,.95,.35,.95,.8],fog:[-2,.99,.05,.95,.08]};
 function choose(name){const p=profiles[name];target={...state,temperature:p?p[0]:-15+20*random(),humidity:p?p[1]:.35+.65*random(),wind:p?p[2]:random()**1.7,cloud:p?p[3]:random(),precip:p?p[4]:random()**1.3,direction:state.direction+(random()-.5)*3};}
 const fronts=['snow','blizzard','calm','fog','sleet','rain','snow'];
 function setMode(name){if(name!=='auto'&&!profiles[name])return false;mode=name;elapsed=0;if(name==='auto'){front=0;choose(fronts[front]);interval=12;}else choose(name);return true;}
 setMode('auto');
 function tick(dt){elapsed+=dt;if(mode==='auto'&&elapsed>interval){elapsed=0;interval=16+random()*16;front=(front+1)%fronts.length;choose(fronts[front]);target.direction+=(random()-.5)*.8;}const a=1-Math.exp(-dt/5);for(const k of ['temperature','humidity','wind','direction','cloud','precip'])state[k]+=(target[k]-state[k])*a;const wet=Math.max(0,Math.min(1,(state.temperature+1)/3));state.rain=wet*state.precip;state.snow=(1-wet)*state.precip;state.sleet=Math.max(0,1-Math.abs(state.temperature)/2)*state.precip*.7;state.fog=Math.max(0,(state.humidity-.75)*3)*(1-state.wind);state.drift=Math.max(.02,Math.min(1,state.drift+dt*(state.snow*(.001+.004*state.wind)-wet*.004)));return state;}
 return {state,tick,setMode,get mode(){return mode},get front(){return fronts[front]}};
}
