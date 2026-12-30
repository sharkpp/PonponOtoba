// Builtin background illustrations (SVG scenes) and builtin sounds.
export function sceneSVG(kind: string): string {
  const sky = ({animals:"#bee8ff",music:"#ffe6f0",vehicle:"#cdeeff",sea:"#aae1fa",forest:"#cdf0d7",food:"#fff0cd",piano:"#f3e9ff",toy:"#fff3d6"} as Record<string,string>)[kind]||"#bee8ff";
  let inner=`<rect width="800" height="600" fill="${sky}"/><circle cx="560" cy="105" r="46" fill="#ffc94d"/>`;
  const cloud=(x: number,y: number,s: number)=>`<g fill="#fff"><circle cx="${x-s}" cy="${y}" r="${s*.7}"/><circle cx="${x}" cy="${y-8}" r="${s}"/><circle cx="${x+s}" cy="${y}" r="${s*.75}"/></g>`;
  inner+=cloud(320,100,40)+cloud(500,72,32);
  const hills=`<ellipse cx="180" cy="640" rx="420" ry="240" fill="#96d78c"/><ellipse cx="640" cy="660" rx="400" ry="250" fill="#78c87d"/>`;
  const cat=(x: number,y: number,s: number)=>`<g><polygon points="${x-s*.62},${y-s*.35} ${x-s*.55},${y-s*.95} ${x-s*.12},${y-s*.62}" fill="#ffaa50"/>
    <polygon points="${x+s*.62},${y-s*.35} ${x+s*.55},${y-s*.95} ${x+s*.12},${y-s*.62}" fill="#ffaa50"/>
    <circle cx="${x}" cy="${y}" r="${s*.72}" fill="#ffaa50"/>
    <circle cx="${x-s*.28}" cy="${y-s*.08}" r="${s*.09}" fill="#263238"/><circle cx="${x+s*.28}" cy="${y-s*.08}" r="${s*.09}" fill="#263238"/>
    <path d="M${x-s*.22} ${y+s*.1} Q${x} ${y+s*.38} ${x+s*.22} ${y+s*.1}" stroke="#263238" stroke-width="${s*.07}" fill="none" stroke-linecap="round"/></g>`;
  const dog=(x: number,y: number,s: number)=>`<g><ellipse cx="${x-s*.68}" cy="${y-s*.15}" rx="${s*.3}" ry="${s*.6}" fill="#966a46"/>
    <ellipse cx="${x+s*.68}" cy="${y-s*.15}" rx="${s*.3}" ry="${s*.6}" fill="#966a46"/>
    <circle cx="${x}" cy="${y}" r="${s*.72}" fill="#be8c5f"/>
    <ellipse cx="${x}" cy="${y+s*.34}" rx="${s*.38}" ry="${s*.28}" fill="#f0d7b4"/>
    <circle cx="${x-s*.28}" cy="${y-s*.18}" r="${s*.09}" fill="#263238"/><circle cx="${x+s*.28}" cy="${y-s*.18}" r="${s*.09}" fill="#263238"/>
    <ellipse cx="${x}" cy="${y+s*.24}" rx="${s*.16}" ry="${s*.12}" fill="#263238"/></g>`;
  const bird=(x: number,y: number,s: number)=>`<g><ellipse cx="${x}" cy="${y}" rx="${s*.75}" ry="${s*.65}" fill="#5aaaf0"/>
    <ellipse cx="${x-s*.5}" cy="${y+s*.28}" rx="${s*.42}" ry="${s*.3}" fill="#3c82d2"/>
    <circle cx="${x+s*.32}" cy="${y-s*.2}" r="${s*.11}" fill="#fff"/><circle cx="${x+s*.35}" cy="${y-s*.2}" r="${s*.06}" fill="#263238"/>
    <polygon points="${x+s*.68},${y-s*.05} ${x+s*1.08},${y+s*.12} ${x+s*.66},${y+s*.3}" fill="#ffc94d"/></g>`;
  const note=(x: number,y: number,s: number,c: string)=>`<g fill="${c}"><ellipse cx="${x-s*.2}" cy="${y+s*.55}" rx="${s*.36}" ry="${s*.28}"/>
    <rect x="${x+s*.1}" y="${y-s*.85}" width="${s*.14}" height="${s*1.4}"/>
    <polygon points="${x+s*.1},${y-s*.85} ${x+s*.72},${y-s*.6} ${x+s*.72},${y-s*.05} ${x+s*.1},${y-s*.3}"/></g>`;
  const frog=(x: number,y: number,s: number)=>`<g><circle cx="${x-s*.42}" cy="${y-s*.55}" r="${s*.3}" fill="#69be6e"/>
    <circle cx="${x+s*.42}" cy="${y-s*.55}" r="${s*.3}" fill="#69be6e"/>
    <ellipse cx="${x}" cy="${y}" rx="${s*.85}" ry="${s*.68}" fill="#7ed37e"/>
    <circle cx="${x-s*.42}" cy="${y-s*.55}" r="${s*.14}" fill="#fff"/>
    <circle cx="${x+s*.42}" cy="${y-s*.55}" r="${s*.14}" fill="#fff"/>
    <circle cx="${x-s*.42}" cy="${y-s*.55}" r="${s*.07}" fill="#263238"/>
    <circle cx="${x+s*.42}" cy="${y-s*.55}" r="${s*.07}" fill="#263238"/>
    <path d="M${x-s*.4} ${y+s*.12} Q${x} ${y+s*.5} ${x+s*.4} ${y+s*.12}" stroke="#263238" stroke-width="${s*.08}" fill="none" stroke-linecap="round"/></g>`;
  const rabbit=(x: number,y: number,s: number)=>`<g><ellipse cx="${x-s*.34}" cy="${y-s*1.05}" rx="${s*.22}" ry="${s*.62}" fill="#fff"/>
    <ellipse cx="${x+s*.34}" cy="${y-s*1.05}" rx="${s*.22}" ry="${s*.62}" fill="#fff"/>
    <ellipse cx="${x-s*.34}" cy="${y-s*1.05}" rx="${s*.1}" ry="${s*.42}" fill="#ffafc8"/>
    <ellipse cx="${x+s*.34}" cy="${y-s*1.05}" rx="${s*.1}" ry="${s*.42}" fill="#ffafc8"/>
    <circle cx="${x}" cy="${y}" r="${s*.7}" fill="#fff"/>
    <circle cx="${x-s*.26}" cy="${y-s*.1}" r="${s*.09}" fill="#263238"/>
    <circle cx="${x+s*.26}" cy="${y-s*.1}" r="${s*.09}" fill="#263238"/>
    <ellipse cx="${x}" cy="${y+s*.16}" rx="${s*.13}" ry="${s*.09}" fill="#ff8fab"/></g>`;
  if(kind==="animals")inner+=hills+cat(305,362,78)+dog(445,372,76)+bird(512,252,50)
    +frog(362,472,50)+rabbit(492,478,52);
  else if(kind==="piano"){
    inner+=`<rect x="238" y="205" width="324" height="280" rx="22" fill="#263238"/>`;
    for(let i=0;i<5;i++)
      inner+=`<rect x="${250+i*60}" y="222" width="54" height="246" rx="10" fill="#fff"/>`;
    for(const i of [0,1,3])
      inner+=`<rect x="${282+i*60}" y="222" width="36" height="150" rx="8" fill="#263238"/>`;
    const cols=["#ff7a66","#ffc94d","#69be6e","#5aaaf0","#9775fa"];
    for(let i=0;i<5;i++)
      inner+=`<circle cx="${277+i*60}" cy="425" r="17" fill="${cols[i]}"/>`;
  }
  else if(kind==="toy"){
    inner+=`<ellipse cx="400" cy="680" rx="560" ry="240" fill="#ffe1a8"/>`;
    const shapes: [number,number,number,string][] = [[315,300,62,"#ff7a66"],[445,268,54,"#ffc94d"],[520,385,60,"#2bb3a3"],
      [340,460,56,"#5aaaf0"],[475,480,50,"#9775fa"]];
    for(const [x,y,r,c] of shapes)
      inner+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>
        <circle cx="${x-r*.32}" cy="${y-r*.34}" r="${r*.2}" fill="rgba(255,255,255,.65)"/>`;
  }
  else if(kind==="music")inner+=`<ellipse cx="400" cy="680" rx="560" ry="240" fill="#ffcdDC"/>`
    +note(320,335,98,"#ff7a66")+note(435,262,84,"#2bb3a3")+note(525,395,72,"#9775fa");
  else if(kind==="vehicle")inner+=`<rect y="470" width="800" height="130" fill="#78828c"/>`
    +[0,1,2,3,4].map(i=>`<rect x="${30+i*160}" y="528" width="80" height="14" fill="#fff"/>`).join("")
    +`<rect x="215" y="225" width="370" height="255" rx="40" fill="#ffc94d"/>`
    +[0,1,2].map(i=>`<rect x="${245+i*115}" y="262" width="92" height="92" rx="14" fill="#bee6fa"/>`).join("")
    +`<circle cx="305" cy="485" r="46" fill="#263238"/><circle cx="500" cy="485" r="46" fill="#263238"/>
      <circle cx="305" cy="485" r="20" fill="#fff"/><circle cx="500" cy="485" r="20" fill="#fff"/>`;
  else if(kind==="sea")inner+=`<rect y="270" width="800" height="330" fill="#50b4e6"/>`
    +[0,1,2].map(r=>[0,1,2,3].map(i=>`<path d="M${60+i*200+(r%2)*90} ${340+r*85} q45 -34 90 0" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round"/>`).join("")).join("")
    +`<ellipse cx="360" cy="440" rx="130" ry="72" fill="#ff7a66"/>
      <polygon points="478,440 575,372 575,508" fill="#f06450"/>
      <circle cx="300" cy="422" r="17" fill="#fff"/><circle cx="300" cy="422" r="9" fill="#263238"/>`;
  else if(kind==="forest")inner+=hills+[[305,200],[425,262],[540,190]].map(([x,s])=>
    `<rect x="${x-13}" y="430" width="26" height="130" fill="#966a46"/>
     <polygon points="${x},${430-s} ${x-s*.62},450 ${x+s*.62},450" fill="#3ca05f"/>`).join("");
  else if(kind==="food")inner+=`<ellipse cx="400" cy="680" rx="560" ry="240" fill="#ffdcAA"/>
    <circle cx="325" cy="385" r="88" fill="#f05050"/><rect x="318" y="262" width="13" height="46" rx="6" fill="#825a32"/>
    <ellipse cx="372" cy="272" rx="42" ry="23" fill="#69be6e"/>
    <rect x="445" y="345" width="170" height="140" rx="18" fill="#ff8fab"/>
    <rect x="445" y="345" width="170" height="52" rx="18" fill="#fff"/>
    <circle cx="530" cy="318" r="30" fill="#dc3246"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">${inner}</svg>`;
}
export const BUILTIN_BGS: [string,string][] =[["animals","どうぶつ"],["music","がっき"],["vehicle","のりもの"],
  ["sea","うみ"],["forest","もり"],["food","たべもの"],["piano","ぴあの"],["toy","おもちゃ"]];
export const bgDataURL=(id: string)=>"data:image/svg+xml;charset=utf-8,"+encodeURIComponent(sceneSVG(id));
export const BUILTIN_SOUNDS: [string, string, number][] = [
  ["pon", "ぽん", 0.4], ["pin", "ぴん", 0.6], ["pop", "ぽっぷ", 0.25], ["drum", "たいこ", 0.5],
  ["bell", "すず", 1.2], ["marimba", "まりんば", 0.5], ["cat", "ねこのこえ風", 0.55],
  ["dog", "いぬのこえ風", 0.5], ["bird", "とりのこえ風", 0.6], ["frog", "かえるのこえ風", 0.6],
  ["horn", "くらくしょん", 0.65], ["whistle", "ふえ", 0.7],
];
export const soundDur = (id: string) =>
  (BUILTIN_SOUNDS.find((s) => s[0] === id) || [])[2] || 0.5;
export const soundLabel = (id: string) =>
  (BUILTIN_SOUNDS.find((s) => s[0] === id) || [])[1] || "内蔵の音";
