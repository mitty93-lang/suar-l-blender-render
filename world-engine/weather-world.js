// Independent cyclical sky clock and game weather effects.
export function skyClock(seconds){
 const h=((18+seconds/15)%24+24)%24;
 const altitude=Math.sin((h-6)*Math.PI/12),daylight=Math.max(0,Math.min(1,(altitude+.09)/.75));
 const dusk=Math.max(0,1-Math.abs(altitude)/.22);
 return {hour:h,daylight,dusk,altitude,phase:h<5?'Night':h<8?'Dawn':h<17?'Day':h<20?'Dusk':'Night'}
}
export function weatherLabel(s){
 if(s.snow>.5&&s.wind>.56)return 'Blizzard';
 if(s.sleet>.35)return 'Sleet';
 if(s.rain>.35)return 'Winter rain';
 if(s.snow>.45)return 'Snowfall';
 if(s.fog>.28)return 'Freezing mist';
 return s.snow>.12?'Light snow':'Clear skies';
}
export function weatherGameplay(s){return {traction:Math.max(.80,1-.12*(s.snow||0)*(s.wind||0)-.07*(s.sleet||0)-.05*(s.drift||0)),exposure:(s.temperature<-9&&(s.wind||0)>.65)?Math.min(1,(-s.temperature-9)/8*(s.wind||0)):0};}
export function navigationCue(p,target){
 const dx=target.x-p.x,dz=target.z-p.z,dist=Math.hypot(dx,dz);
 const directions=['N','NE','E','SE','S','SW','W','NW'];
 return {distance:Math.round(dist),bearing:directions[((Math.round(Math.atan2(dx,-dz)/(Math.PI/4))%8)+8)%8]};
}
