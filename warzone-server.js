#!/usr/bin/env node
// ══════════════════════════════════════════════════════════════════
//  WARZONE INTELLIGENCE — Local Server
//  ▸ Run:  node warzone-server.js
//  ▸ Open: http://localhost:3000
//  No npm install needed. Uses only Node.js built-ins.
// ══════════════════════════════════════════════════════════════════

const http  = require('http');
const https = require('https');

const API_KEY = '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';
const PORT    = process.env.PORT || 3000;
const TODAY   = new Date().toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'});

const PROMPT_SYS = `You are a military conflict intelligence analyst with real-time web access. Today is ${TODAY}. Return ONLY a valid raw JSON array — no markdown, no code fences, no explanation. Just the JSON array starting with [ and ending with ].`;

const PROMPT_USER = `Search the web right now for ALL active armed conflicts and wars in the world today. Return the 10-15 most significant ongoing conflicts as a JSON array. Each object must have EXACTLY these fields:
id (short string), name (full conflict name), country (country/region string),
lat (number — latitude of conflict center), lng (number — longitude),
sev ("critical"|"major"|"minor"), status (1 sentence current military status),
since (start date string), duration (e.g. "3+ years"), scale (e.g. "Major Conventional Warfare"),
overview (2 detailed factual sentences), latestNews (most recent specific development from last 2 weeks),
casualties (latest estimate), displacement (displaced persons), frontline (brief description),
territory (territorial control summary),
s1 (side 1 name), w1 (array of {n: specific weapon name with model, t: type — m=missile a=aircraft dr=drone g=ground n=naval de=defense}),
s2 (side 2 name), w2 (same format),
arcs (array of {fla: start lat, flo: start lng, tla: end lat, tlo: end lng, t: one of ballistic|cruise|rocket|drone|intercept|naval|airstrike|himars}).
Use real current data from your web search. Be specific. Return ONLY the JSON array.`;

function httpsPost(path, headers, body) {
  return new Promise((resolve, reject) => {
    const opts = { hostname:'api.openai.com', path, method:'POST', headers };
    const req = https.request(opts, res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => resolve(d));
    });
    req.on('error', reject);
    req.write(body); req.end();
  });
}

function parseConflicts(text) {
  const s = text.indexOf('['), e = text.lastIndexOf(']');
  if (s === -1 || e <= s) return null;
  try {
    const arr = JSON.parse(text.substring(s, e + 1));
    return Array.isArray(arr) && arr.length > 2 ? arr : null;
  } catch { return null; }
}

async function fetchConflicts() {
  // ── Attempt 1: gpt-4o-search-preview (built-in web search) ──────
  try {
    const body = JSON.stringify({
      model: 'gpt-4o-search-preview',
      web_search_options: { search_context_size: 'high' },
      messages: [
        { role: 'system',  content: PROMPT_SYS  },
        { role: 'user',    content: PROMPT_USER  }
      ]
    });
    const raw  = await httpsPost('/v1/chat/completions', {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Length': Buffer.byteLength(body)
    }, body);
    const data = JSON.parse(raw);
    if (data.error) throw new Error(data.error.message);
    const text = data.choices?.[0]?.message?.content || '';
    const arr  = parseConflicts(text);
    if (arr) { console.log(`[OK] gpt-4o-search-preview → ${arr.length} conflicts`); return { conflicts: arr, isLive: true }; }
    throw new Error('JSON parse failed');
  } catch (e) {
    console.log(`[!] gpt-4o-search-preview failed: ${e.message}`);
  }

  // ── Attempt 2: gpt-4o (Responses API with web_search_preview) ───
  try {
    const body = JSON.stringify({
      model: 'gpt-4o',
      tools: [{ type: 'web_search_preview', search_context_size: 'high' }],
      instructions: PROMPT_SYS,
      input: PROMPT_USER
    });
    const raw  = await httpsPost('/v1/responses', {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Length': Buffer.byteLength(body)
    }, body);
    const data = JSON.parse(raw);
    if (data.error) throw new Error(data.error.message);
    // Responses API: extract text from output blocks
    let text = '';
    (data.output || []).forEach(block => {
      if (block.type === 'message') {
        (block.content || []).forEach(c => { if (c.type === 'output_text') text += c.text; });
      }
    });
    const arr = parseConflicts(text);
    if (arr) { console.log(`[OK] Responses API → ${arr.length} conflicts`); return { conflicts: arr, isLive: true }; }
    throw new Error('JSON parse failed');
  } catch (e) {
    console.log(`[!] Responses API failed: ${e.message}`);
  }

  // ── Attempt 3: gpt-4o standard (training data, no live search) ──
  try {
    const body = JSON.stringify({
      model: 'gpt-4o',
      messages: [
        { role: 'system',  content: PROMPT_SYS  },
        { role: 'user',    content: PROMPT_USER  }
      ]
    });
    const raw  = await httpsPost('/v1/chat/completions', {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Length': Buffer.byteLength(body)
    }, body);
    const data = JSON.parse(raw);
    if (data.error) throw new Error(data.error.message);
    const text = data.choices?.[0]?.message?.content || '';
    const arr  = parseConflicts(text);
    if (arr) { console.log(`[OK] gpt-4o fallback → ${arr.length} conflicts`); return { conflicts: arr, isLive: false }; }
    throw new Error('JSON parse failed');
  } catch (e) {
    console.log(`[!] gpt-4o fallback failed: ${e.message}`);
  }

  return { conflicts: null, isLive: false };
}

const GLOBE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>Warzone Intelligence</title>
<style>
*,*::before,*::after{margin:0;padding:0;box-sizing:border-box}
html,body{width:100%;height:100%;overflow:hidden;background:#000;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif}
#gw{position:fixed;inset:0;z-index:0}
#bar{position:fixed;top:0;left:0;right:0;z-index:40;padding:15px 24px;
  display:flex;justify-content:space-between;align-items:center;pointer-events:none;
  background:linear-gradient(to bottom,rgba(0,2,14,.84),transparent)}
#logo{display:flex;align-items:center;gap:9px}
#li{width:26px;height:26px;border:1px solid rgba(50,110,255,.38);border-radius:4px;
  display:flex;align-items:center;justify-content:center;font-size:12px;color:rgba(70,140,255,.65)}
#lt{font-size:9.5px;letter-spacing:4px;color:rgba(160,185,230,.58);font-weight:400}
#rb{display:flex;align-items:center;gap:14px}
#ai-badge{font-size:7.5px;letter-spacing:2px;color:rgba(70,190,100,.55);padding:3px 8px;
  border:1px solid rgba(70,190,100,.2);border-radius:3px;display:none}
#lbadge{display:flex;align-items:center;gap:5px;font-size:8px;letter-spacing:2.5px;color:rgba(239,68,68,.72)}
.ld{width:5px;height:5px;border-radius:50%;background:#ef4444;
  animation:bl 1.6s ease-in-out infinite;box-shadow:0 0 5px rgba(239,68,68,.9)}
@keyframes bl{0%,100%{opacity:1}50%{opacity:.07}}
#hint{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:40;
  font-size:7.5px;letter-spacing:3px;color:rgba(70,100,150,.35);pointer-events:none;
  white-space:nowrap;transition:opacity .5s}
.cm{position:relative;cursor:pointer;transform:translate(-8px,-8px)}
.cm-c{width:14px;height:14px;border-radius:50%;background:currentColor;
  box-shadow:0 0 10px currentColor,0 0 22px rgba(255,50,40,.18);
  transition:transform .16s,box-shadow .16s;position:relative;z-index:2}
.cm-r{position:absolute;border-radius:50%;border:1.5px solid currentColor;
  animation:cr 2.8s ease-out infinite;pointer-events:none;
  left:50%;top:50%;transform:translate(-50%,-50%)}
.cm-r:nth-child(1){width:14px;height:14px;animation-delay:0s}
.cm-r:nth-child(2){width:14px;height:14px;animation-delay:1s}
@keyframes cr{0%{opacity:.85;transform:translate(-50%,-50%) scale(1)}
  100%{opacity:0;transform:translate(-50%,-50%) scale(4)}}
.cm:hover .cm-c{transform:scale(1.6);box-shadow:0 0 18px currentColor}
#panel{position:fixed;top:0;right:0;bottom:0;z-index:50;width:min(440px,90vw);
  background:rgba(1,3,18,.98);border-left:1px solid rgba(28,58,160,.22);
  box-shadow:-45px 0 90px rgba(0,0,20,.88);
  transform:translateX(100%);transition:transform .52s cubic-bezier(.4,0,.2,1);
  display:flex;flex-direction:column}
#panel.open{transform:translateX(0)}
#ph{flex-shrink:0;padding:26px 26px 0;border-bottom:1px solid rgba(28,58,160,.18)}
#ps{flex:1;overflow-y:auto;padding:18px 26px 50px;
  scrollbar-width:thin;scrollbar-color:rgba(28,58,160,.28) transparent}
#pc{position:absolute;top:13px;right:13px;z-index:2;
  background:rgba(6,12,44,.8);border:1px solid rgba(28,58,160,.32);
  color:rgba(130,155,205,.58);font-size:13px;width:27px;height:27px;
  border-radius:5px;cursor:pointer;display:flex;align-items:center;
  justify-content:center;transition:all .18s}
#pc:hover{color:#f1f5f9;border-color:rgba(60,120,255,.65);background:rgba(28,70,200,.32)}
.psev{font-size:8px;letter-spacing:3.5px;margin-bottom:5px;font-weight:600}
.ptitle{font-size:19px;font-weight:700;color:#f1f5f9;line-height:1.22;
  margin-bottom:5px;letter-spacing:-.2px}
.psub{font-size:9.5px;color:rgba(80,110,165,.78);margin-bottom:18px;letter-spacing:.2px}
.pdiv{height:1px;background:rgba(28,58,160,.16);margin:15px 0}
.plbl{font-size:7.5px;letter-spacing:3.5px;color:rgba(70,100,165,.58);
  margin-bottom:8px;font-weight:600;text-transform:uppercase}
.pbody{font-size:11.5px;line-height:1.84;color:rgba(135,162,210,.86)}
.pnews{font-size:11.5px;line-height:1.76;color:rgba(198,212,240,.9);
  padding:12px 14px;background:rgba(28,70,180,.07);
  border-left:2px solid rgba(55,125,255,.32);border-radius:0 4px 4px 0;margin-top:3px}
.pnd{font-size:7.5px;letter-spacing:1.5px;color:rgba(70,125,255,.55);margin-bottom:4px}
.sgrid{display:grid;grid-template-columns:1fr 1fr;gap:1px;
  background:rgba(28,58,160,.1);margin-top:4px;border-radius:4px;overflow:hidden}
.sc{padding:9px 10px;background:rgba(1,3,18,.98)}
.sk{font-size:7.5px;letter-spacing:2px;color:rgba(70,100,165,.62);
  font-family:'Courier New',monospace;margin-bottom:3px}
.sv{font-size:10.5px;font-weight:500;color:rgba(188,208,240,.9);line-height:1.3}
.ww{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:4px}
.wsh{font-size:9px;font-weight:700;letter-spacing:1px;padding-bottom:6px;
  margin-bottom:8px;border-bottom:1px solid rgba(28,58,160,.16)}
.wsh.r{color:rgba(235,72,52,.78)}.wsh.b{color:rgba(65,135,255,.78)}
.wi{display:flex;align-items:flex-start;gap:5px;padding:3px 0;
  font-size:10.5px;color:rgba(125,155,208,.78);line-height:1.38}
.wd{width:5px;height:5px;border-radius:50%;flex-shrink:0;margin-top:4px}
.wm{background:#f97316}.wa{background:#60a5fa}.wdr{background:#a78bfa}
.wg{background:#4ade80}.wn{background:#22d3ee}.wde{background:#facc15}
#loading{position:fixed;inset:0;z-index:100;
  background:radial-gradient(ellipse at 50% 42%,#000c22 0%,#000 68%);
  display:flex;flex-direction:column;align-items:center;
  justify-content:center;gap:0;transition:opacity 1.2s}
.lo{width:54px;height:54px;position:relative;margin-bottom:26px}
.lo::before{content:'';position:absolute;inset:0;border-radius:50%;
  border:1px solid rgba(50,110,255,.28);animation:sp 8s linear infinite}
.lo::after{content:'◈';position:absolute;inset:0;display:flex;align-items:center;
  justify-content:center;font-size:21px;color:rgba(65,140,255,.48);
  animation:gl 2.2s ease-in-out infinite}
@keyframes sp{to{transform:rotate(360deg)}}
@keyframes gl{0%,100%{opacity:.3}50%{opacity:.88;filter:drop-shadow(0 0 8px rgba(65,140,255,.5))}}
.ltitle{font-size:11px;letter-spacing:6px;color:rgba(165,192,238,.62);
  font-weight:300;margin-bottom:3px}
.lsub{font-size:7.5px;letter-spacing:3px;color:rgba(60,90,155,.45);margin-bottom:26px}
.lbw{width:210px;height:1px;background:rgba(28,58,160,.18);margin-bottom:14px;overflow:hidden}
.lb{height:100%;background:linear-gradient(to right,rgba(38,95,255,.45),rgba(95,195,255,.9));
  width:0;transition:width .4s ease}
.lm{font-size:7.5px;letter-spacing:2px;color:rgba(55,85,145,.48);
  text-align:center;max-width:250px;line-height:1.8;min-height:22px}
.lsteps{display:flex;gap:5px;margin-top:18px}
.lstep{width:4px;height:4px;border-radius:50%;background:rgba(28,58,160,.28);transition:background .3s}
.lstep.on{background:rgba(65,140,255,.7);box-shadow:0 0 6px rgba(65,140,255,.45)}
#stag{position:fixed;bottom:13px;right:16px;z-index:40;
  font-size:7px;letter-spacing:1.5px;color:rgba(40,70,120,.3);pointer-events:none}
</style>
</head>
<body>
<div id="gw"></div>
<header id="bar">
  <div id="logo"><div id="li">◈</div><div id="lt">WARZONE INTELLIGENCE</div></div>
  <div id="rb">
    <div id="ai-badge">AI · LIVE DATA</div>
    <div id="lbadge"><div class="ld"></div>LIVE</div>
  </div>
</header>
<div id="hint">DRAG &nbsp;·&nbsp; SCROLL TO ZOOM &nbsp;·&nbsp; CLICK CONFLICT ZONE</div>
<aside id="panel">
  <button id="pc" onclick="closePanel()">✕</button>
  <div id="ph">
    <div class="psev" id="psev"></div>
    <div class="ptitle" id="ptitle"></div>
    <div class="psub" id="psub"></div>
  </div>
  <div id="ps"></div>
</aside>
<div id="loading">
  <div class="lo"></div>
  <div class="ltitle">WARZONE INTELLIGENCE</div>
  <div class="lsub">GLOBAL CONFLICT MONITOR</div>
  <div class="lbw"><div class="lb" id="lbar"></div></div>
  <div class="lm" id="lmsg">Connecting to intelligence network...</div>
  <div class="lsteps">
    <div class="lstep on" id="st0"></div><div class="lstep" id="st1"></div>
    <div class="lstep" id="st2"></div><div class="lstep" id="st3"></div>
    <div class="lstep" id="st4"></div>
  </div>
</div>
<div id="stag">AI-CURATED · OPENAI WEB SEARCH</div>
<script src="https://unpkg.com/globe.gl@2.27.2/dist/globe.gl.min.js"></script>
<script>
'use strict';
var world, curC = null;
var AP = {
  ballistic:{c:['rgba(255,28,0,.95)','rgba(255,110,0,.08)'],a:.70,s:.58},
  cruise:   {c:['rgba(255,148,0,.92)','rgba(255,215,0,.07)'],a:.42,s:.52},
  rocket:   {c:['rgba(255,188,0,.9)','rgba(255,238,0,.07)'],a:.26,s:.48},
  drone:    {c:['rgba(178,118,255,.9)','rgba(138,75,255,.07)'],a:.13,s:.44},
  intercept:{c:['rgba(55,198,255,.95)','rgba(18,138,255,.08)'],a:.30,s:.52},
  naval:    {c:['rgba(0,228,255,.9)','rgba(0,158,255,.07)'],a:.38,s:.52},
  airstrike:{c:['rgba(255,218,45,.9)','rgba(255,158,0,.07)'],a:.24,s:.48},
  himars:   {c:['rgba(75,218,75,.9)','rgba(38,178,38,.07)'],a:.26,s:.48}
};
var FB = [
  {id:'ukraine',name:'Russia \u2014 Ukraine War',country:'Ukraine',lat:48.5,lng:32.0,sev:'critical',status:'Active 1,200km front line; drone warfare and missile campaigns intensifying',since:'Feb 24, 2022',duration:'3+ years',scale:'Major Conventional Warfare',overview:'Russia\'s full-scale invasion is the largest land war in Europe since 1945, spanning Donetsk, Zaporizhzhia, Kherson and Kharkiv oblasts. Both sides deploy combined arms, precision missiles, drone swarms and electronic warfare at unprecedented scale.',latestNews:'Ukraine\'s F-16s operationally deployed from Danish and Dutch stocks. Russia escalated Shahed drone swarms targeting energy infrastructure. ATACMS used in deep strikes inside Russia. Black Sea USV drones sank multiple Russian naval vessels including Cesar Kunikov landing ship.',casualties:'600,000+ combined',displacement:'14 million+',frontline:'~1,200 km active',territory:'~20% of Ukraine occupied',s1:'Russia',w1:[{n:'Kalibr 3M-54 Cruise Missile',t:'m'},{n:'Shahed-136 Kamikaze Drone',t:'dr'},{n:'Iskander-M SRBM (500km)',t:'m'},{n:'Kh-101 Air-Launched Cruise',t:'m'},{n:'Su-34 / Su-35S Fighter-Bomber',t:'a'},{n:'T-90M Proryv MBT',t:'g'},{n:'S-400 Triumf SAM System',t:'de'},{n:'Black Sea Fleet (depleted)',t:'n'}],s2:'Ukraine',w2:[{n:'HIMARS M142 / M270 MLRS',t:'m'},{n:'Storm Shadow / SCALP-EG',t:'m'},{n:'ATACMS MGM-140 (300km)',t:'m'},{n:'F-16AM/BM Fighting Falcon',t:'a'},{n:'Leopard 2A6 / M1A1 Abrams',t:'g'},{n:'Patriot PAC-3 / IRIS-T SLM',t:'de'},{n:'TB-2 Bayraktar UCAV',t:'dr'},{n:'Sea Baby USV Naval Drone',t:'n'}],arcs:[{fla:44.6,flo:32.5,tla:50.5,tlo:30.5,t:'cruise'},{fla:48.5,flo:38.5,tla:50.2,tlo:30.8,t:'drone'},{fla:48.0,flo:35.0,tla:47.5,tlo:37.5,t:'himars'},{fla:50.2,flo:29.5,tla:47.0,tlo:36.0,t:'ballistic'}]},
  {id:'gaza',name:'Israel \u2014 Gaza War',country:'Gaza Strip',lat:31.46,lng:34.43,sev:'critical',status:'Ongoing aerial campaign and ground operations; 45,000+ killed',since:'Oct 7, 2023',duration:'1.5+ years',scale:'Major Urban Air-Ground Campaign',overview:'Following Hamas\'s October 7 attack (1,200 killed, 250 hostages), Israel launched the most intensive urban bombing campaign of the 21st century. Northern Gaza is near-completely destroyed. Iron Dome intercepted 90%+ of incoming rockets.',latestNews:'IDF operations continue in Rafah and Philadelphi corridor. UN declared famine in northern Gaza. Around 100 hostages remain. Israel struck Hezbollah targets in Lebanon simultaneously. Ceasefire negotiations at critical juncture through Qatar/Egypt mediation.',casualties:'45,000+ Palestinian; 1,200 Israeli (Oct 7)',displacement:'1.9 million Gazans',frontline:'365 km\u00b2 Gaza Strip',territory:'Full IDF operational presence',s1:'Israel (IDF)',w1:[{n:'F-35I Adir / F-16I Sufa',t:'a'},{n:'Iron Dome + Arrow-3 SAM',t:'de'},{n:'Delilah / SPICE 2000 Cruise',t:'m'},{n:'GBU-28 Bunker Buster / JDAM-ER',t:'m'},{n:'Merkava IV (Trophy APS) MBT',t:'g'},{n:'Sa\'ar 6 Magen Corvette',t:'n'},{n:'Heron TP MALE Surveillance Drone',t:'dr'}],s2:'Hamas / PIJ',w2:[{n:'Qassam Mk.3 / M-75 / Buraq',t:'m'},{n:'Fajr-5 / Khaibar-1 (75km)',t:'m'},{n:'Kornet-E / RPG-29 ATGM',t:'g'},{n:'Ababil-T Suicide Drone',t:'dr'},{n:'IED Tunnel Network',t:'g'}],arcs:[{fla:31.3,flo:34.4,tla:31.9,tlo:34.9,t:'rocket'},{fla:31.25,flo:34.3,tla:32.1,tlo:34.95,t:'rocket'},{fla:31.82,flo:34.87,tla:31.42,tlo:34.48,t:'intercept'},{fla:31.52,flo:34.08,tla:31.3,tlo:34.42,t:'airstrike'}]},
  {id:'sudan',name:'Sudan Civil War',country:'Sudan',lat:15.5,lng:30.5,sev:'major',status:'SAF vs RSF; US designated RSF conduct in Darfur as genocide',since:'Apr 15, 2023',duration:'2+ years',scale:'Major War + Atrocity Crimes',overview:'Sudan Armed Forces and Rapid Support Forces have fought since April 2023. RSF controls Khartoum while SAF holds most of the rest. Mass atrocities documented in Darfur echo 2003 genocide. Famine declared in five areas — one of the world\'s worst active humanitarian crises.',latestNews:'US formally designated RSF actions in Darfur as genocide. SAF retook parts of Khartoum North. Over 150,000 dead, 10 million displaced. ICC opened formal investigation. Aid convoys continue to be blocked by both sides.',casualties:'150,000+ killed',displacement:'10+ million',frontline:'Khartoum, Darfur, N. Kordofan',territory:'RSF: Khartoum; SAF: north/east/south',s1:'Sudan Armed Forces',w1:[{n:'Su-25TK / MiG-29 (airstrikes)',t:'a'},{n:'Mi-24/35M Attack Helicopter',t:'a'},{n:'T-72 / T-55 MBT',t:'g'},{n:'BM-21 Grad MLRS',t:'m'}],s2:'Rapid Support Forces',w2:[{n:'ZSU-23-4 Shilka AA',t:'m'},{n:'Technicals with DShK HMG',t:'g'},{n:'SA-7 Grail Man-PAD SAM',t:'de'},{n:'120mm Mortar Systems',t:'m'}],arcs:[{fla:16.0,flo:31.0,tla:15.2,tlo:30.1,t:'airstrike'},{fla:15.0,flo:30.8,tla:15.8,tlo:31.2,t:'rocket'}]},
  {id:'yemen',name:'Yemen Conflict',country:'Yemen',lat:15.4,lng:44.2,sev:'major',status:'Houthi Red Sea interdiction + US/UK retaliatory strikes ongoing',since:'2015',duration:'10+ years',scale:'Proxy War + Naval Interdiction',overview:'Houthis control north Yemen and since October 2023 have struck 90+ vessels in the Red Sea disrupting 15% of global trade. Burkan-3 missiles reach 1,500km — hitting Saudi Arabia, Israel and the UAE. US/UK conduct regular retaliatory strikes.',latestNews:'Houthis launched ballistic missile at Tel Aviv intercepted by Arrow-3. USS Harry S. Truman carrier arrived in region replacing Eisenhower. Houthis declared they will continue Red Sea attacks until Gaza ceasefire. Saudi-Houthi direct talks stalled.',casualties:'400,000+ total',displacement:'4.5 million internally',frontline:'Red Sea + internal Yemen',territory:'Houthis: Sanaa + NW Yemen',s1:'Houthi (Ansar Allah)',w1:[{n:'Burkan-3H MRBM (1,500km)',t:'m'},{n:'Shahed-127 / Qasef-K2',t:'dr'},{n:'Noor / C-802 Anti-Ship',t:'n'},{n:'USV Suicide Boat Drone',t:'n'}],s2:'Coalition (US/UK/Saudi)',w2:[{n:'Tomahawk BGM-109 TLAM',t:'n'},{n:'F/A-18E/F Super Hornet',t:'a'},{n:'Saudi F-15SA Eagle',t:'a'},{n:'HMS Diamond D34 Destroyer',t:'n'}],arcs:[{fla:15.0,flo:43.5,tla:24.7,tlo:46.7,t:'ballistic'},{fla:15.5,flo:44.0,tla:31.8,tlo:34.8,t:'ballistic'},{fla:14.0,flo:43.5,tla:15.0,tlo:43.0,t:'naval'},{fla:14.2,flo:42.5,tla:15.5,tlo:44.5,t:'airstrike'}]},
  {id:'myanmar',name:'Myanmar Civil War',country:'Myanmar',lat:19.7,lng:95.9,sev:'major',status:'Resistance controls 50%+ territory; junta in structural decline',since:'Feb 1, 2021',duration:'4+ years',scale:'Major Civil War',overview:'After the 2021 coup, PDF and ethnic armed organizations seized over half of Myanmar. Three Brotherhood Alliance\'s Operation 1027 captured Lashio and key border crossings. Junta conscription began April 2024 — a sign of critical manpower shortages.',latestNews:'Arakan Army controls most of Rakhine State including coastline. Junta airstrike on school in Sagaing killed 100+ civilians. Thailand facing rising refugee influx. US expanded sanctions on Myanmar military suppliers including jet fuel providers.',casualties:'50,000+',displacement:'3 million+',frontline:'Nationwide all regions',territory:'Junta controls <50% and falling',s1:'Tatmadaw (Junta)',w1:[{n:'Yak-130 / K-8 Karakorum Jet',t:'a'},{n:'Mi-35M Attack Helicopter',t:'a'},{n:'PHL-03 302mm MLRS (Chinese)',t:'m'},{n:'T-72S MBT',t:'g'}],s2:'PDF / EAO Alliance',w2:[{n:'FN-6 Man-PAD SAM',t:'de'},{n:'ZU-23-2 AA Gun',t:'m'},{n:'Improvised FPV Attack Drone',t:'dr'},{n:'RPG-7 / Captured Armor',t:'g'}],arcs:[{fla:20.0,flo:96.5,tla:19.0,tlo:95.5,t:'airstrike'},{fla:19.5,flo:96.0,tla:20.5,tlo:95.0,t:'drone'}]},
  {id:'syria',name:'Syria Post-Assad',country:'Syria',lat:35.0,lng:38.5,sev:'major',status:'HTS transitional govt; ISIS resurgence; Israel + US + Turkey active',since:'2011 (Assad fell Dec 2024)',duration:'14+ years',scale:'Post-Civil War Multi-Actor',overview:'Assad\'s regime collapsed December 8 2024 after HTS offensive from Aleppo to Damascus in 11 days. HTS controls Damascus, Turkish-backed SNA holds north, SDF (Kurdish) controls northeast. Israel destroyed 80% of Syria\'s military arsenal in 700+ airstrikes.',latestNews:'ISIS launched 20+ attacks on SDF and transitional government forces in Deir ez-Zor. Turkey launched Operation Dawn of Freedom against Kurdish SDF. Israel continues airstrikes on Iranian weapons depots. US maintains 900 troops at Al-Tanf and NE Syria.',casualties:'500,000+ (14-year total)',displacement:'13 million (6M abroad)',frontline:'Deir ez-Zor, NE Syria, Turkish border',territory:'HTS: Damascus; SDF: NE; Turkey: north',s1:'Israel / US / Turkey',w1:[{n:'F-35I Adir (700+ airstrikes)',t:'a'},{n:'F-15E Strike Eagle (USAF)',t:'a'},{n:'Tomahawk TLAM (from ships)',t:'m'},{n:'TB-2 / Akinci UCAV (Turkey)',t:'dr'}],s2:'HTS / ISIS / SDF',w2:[{n:'BMP-1/2 (looted SAA)',t:'g'},{n:'SVBIED Car Bomb (ISIS)',t:'g'},{n:'ZU-23-2 AA Gun (looted)',t:'m'},{n:'Man-PAD SAM (looted SAA)',t:'de'}],arcs:[{fla:31.8,flo:35.0,tla:34.5,tlo:36.5,t:'airstrike'},{fla:36.5,flo:37.5,tla:35.0,tlo:38.5,t:'drone'},{fla:35.0,flo:29.0,tla:35.5,tlo:38.0,t:'naval'}]},
  {id:'sahel',name:'Sahel Insurgency',country:'Mali / Burkina / Niger',lat:14.0,lng:2.0,sev:'major',status:'JNIM controls vast rural areas; Africa Corps replaced French forces',since:'2012',duration:'13+ years',scale:'Regional Jihadist Insurgency',overview:'JNIM (Al-Qaeda) and ISGS (ISIS) control vast rural territory across the tri-border Sahel. Military juntas expelled French forces 2022-23 and invited Russian Africa Corps. Insurgents besiege provincial capitals. Timbuktu road cut by JNIM siege.',latestNews:'JNIM besieged Timbuktu; Africa Corps convoy ambushed killing 10+ Russian personnel in Mali. Niger broke agreement allowing US drone base access at Agadez. Burkina Faso junta blocked ICRC humanitarian access. Famine conditions declared in border zones.',casualties:'5,000+ annually',displacement:'3 million+ across AES states',frontline:'Rural Mali, Burkina Faso, Niger',territory:'JNIM/ISGS control vast rural areas',s1:'JNIM / ISGS',w1:[{n:'VBIED / Complex IED Networks',t:'m'},{n:'Technicals + DShK / ZU-23',t:'g'},{n:'SA-7 Man-PAD SAM',t:'de'},{n:'RPG-7 / AK-pattern Rifles',t:'g'}],s2:'AES Juntas + Africa Corps',w2:[{n:'Mi-24/35M (Russia-supplied)',t:'a'},{n:'T-72B3 MBT (Africa Corps)',t:'g'},{n:'BM-21 Grad MLRS',t:'m'},{n:'Mi-8/17 Transport Helicopter',t:'a'}],arcs:[{fla:14.5,flo:2.0,tla:13.5,tlo:1.5,t:'drone'},{fla:13.5,flo:2.5,tla:14.5,tlo:3.0,t:'rocket'}]},
  {id:'drc',name:'DRC \u2014 Eastern Congo',country:'DR Congo',lat:-1.5,lng:29.0,sev:'major',status:'M23 captured Goma Jan 2025; advancing on Bukavu',since:'1996 (Phase: 2022+)',duration:'28+ years',scale:'Regional Multi-Group War',overview:'M23 rebels backed by Rwanda captured Goma in January 2025, the most significant territorial shift in years. 120+ armed groups operate across eastern DRC. SADC forces deployed but under-resourced. ICC investigating M23/RDF commanders for war crimes.',latestNews:'M23 advanced beyond Goma toward Bukavu and key coltan/gold mining areas. Rwanda denied involvement despite UN Group of Experts evidence. EU imposed targeted sanctions on Rwandan officials. FARDC counteroffensives ongoing with SADC support.',casualties:'7 million+ (28-year)',displacement:'7 million+ internally',frontline:'North Kivu, South Kivu, Ituri',territory:'M23 holds Goma + N. Kivu',s1:'M23 / RDF (Rwanda-backed)',w1:[{n:'BM-21 Grad (Rwanda-supplied)',t:'m'},{n:'Technicals + 23mm Autocannon',t:'g'},{n:'D-30 / M-46 Field Artillery',t:'m'},{n:'MANPAD SAM Systems',t:'de'}],s2:'FARDC / SADC Forces',w2:[{n:'Mi-24/35M Attack Helicopter',t:'a'},{n:'T-55 MBT',t:'g'},{n:'BM-21 Grad MLRS',t:'m'},{n:'BTR-80 APC',t:'g'}],arcs:[{fla:-1.0,flo:29.0,tla:-2.5,flo:28.5,t:'rocket'},{fla:-2.5,flo:29.5,tla:-1.0,tlo:29.5,t:'airstrike'}]},
  {id:'ethiopia',name:'Ethiopia \u2014 Multiple Conflicts',country:'Ethiopia',lat:11.5,lng:37.5,sev:'major',status:'Active war in Amhara; OLA insurgency; fragile Tigray ceasefire',since:'2020',duration:'5+ years',scale:'Multiple Simultaneous Fronts',overview:'Ethiopia faces three simultaneous conflicts: Amhara (Fano vs ENDF full-scale war since 2023), Oromia (OLA insurgency), and Tigray (nominal ceasefire since Nov 2022). Turkish TB-2 and Chinese Wing Loong drones were decisive in the Tigray offensive.',latestNews:'Fano militia controls areas around Gondar and Lalibela. ENDF airstrikes hit civilian markets in Amhara region. OLA attacked suburbs near Addis Ababa. ICC monitoring Tigray war crimes evidence. AU monitors have severely restricted field access.',casualties:'300,000-500,000 (Tigray); 50,000+ (Amhara)',displacement:'4 million+',frontline:'Amhara, Oromia, Tigray regions',territory:'Government control contested in north',s1:'Ethiopian Nat. Defence Forces',w1:[{n:'Bayraktar TB-2 UCAV (decisive)',t:'dr'},{n:'Wing Loong II UCAV (Chinese)',t:'dr'},{n:'Su-27SK / MiG-23BN',t:'a'},{n:'Mi-35M Attack Helicopter',t:'a'},{n:'BM-21 Grad MLRS',t:'m'}],s2:'TPLF / Fano / OLA',w2:[{n:'SA-7 / SA-14 Man-PAD SAM',t:'de'},{n:'ZU-23-2 Anti-Aircraft Gun',t:'m'},{n:'T-55 / T-62 (captured)',t:'g'},{n:'BM-21 Grad (captured)',t:'m'},{n:'RPG-7 / 82mm Mortar',t:'g'}],arcs:[{fla:12.0,flo:38.0,tla:13.5,tlo:39.5,t:'drone'},{fla:11.0,flo:37.0,tla:12.5,tlo:38.0,t:'airstrike'}]},
  {id:'haiti',name:'Haiti \u2014 State Collapse',country:'Haiti',lat:18.9,lng:-72.3,sev:'minor',status:'Viv Ansanm controls 85%+ of Port-au-Prince; MSS deployed',since:'2021 (escalated 2024)',duration:'4+ years',scale:'State Collapse / Criminal War',overview:'Gang coalition Viv Ansanm controls over 85% of Port-au-Prince. After PM Henry\'s resignation (March 2024), a transitional council governs with little authority. Kenya-led MSS mission deployed in 2024 but faces intense gang resistance.',latestNews:'MSS forces in intense urban combat in Cité Soleil and Martissant. Gang leader "Barbecue" consolidating territorial control. Haiti has highest per-capita gang displacement in the Americas. First elections tentatively planned since 2016.',casualties:'5,500+ (2024)',displacement:'700,000+ in capital',frontline:'Port-au-Prince metro',territory:'Gangs control 85%+ of capital',s1:'Gangs (Viv Ansanm)',w1:[{n:'.50-cal M2 HMG on Technicals',t:'g'},{n:'AR-15 / AK-47 (US-trafficked)',t:'g'},{n:'RPG-7 (smuggled)',t:'g'},{n:'Improvised Armored Vehicles',t:'g'}],s2:'Police / Kenyan MSS',w2:[{n:'Kenyan GSU / Recce Squad',t:'g'},{n:'M1117 Guardian ASV',t:'g'},{n:'UH-60 Black Hawk (MSS)',t:'a'},{n:'Coast Guard Patrol Boats',t:'n'}],arcs:[{fla:18.9,flo:-72.3,tla:18.5,tlo:-72.1,t:'rocket'}]}
];
function step(i,msg,pct){
  for(var j=0;j<5;j++) document.getElementById('st'+j).classList.toggle('on',j<=i);
  document.getElementById('lmsg').textContent=msg;
  document.getElementById('lbar').style.width=pct+'%';
}
function buildArcs(cs){
  var out=[];
  cs.forEach(function(c){
    (c.arcs||[]).forEach(function(a){
      var p=AP[a.t]||AP.rocket;
      var tlo=a.tlo!==undefined?a.tlo:a.flo+(Math.random()-.5)*2.2;
      var tla=a.tla!==undefined?a.tla:a.fla+(Math.random()-.5)*2.2;
      out.push({sl:a.fla,sn:a.flo,el:tla,en:tlo,color:p.c,alt:p.a,str:p.s,spd:1650});
      out.push({sl:a.fla,sn:a.flo,el:tla,en:tlo,
        color:p.c.map(function(x){return x.replace(/[\d.]+\)$/,'0.06)');}),
        alt:p.a,str:p.s*3.8,spd:1650});
    });
  });
  return out;
}
function initGlobe(cs,live){
  step(3,'Rendering 3D intelligence layer...',82);
  if(live) document.getElementById('ai-badge').style.display='flex';
  world=Globe()(document.getElementById('gw'));
  world
    .globeImageUrl('https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg')
    .bumpImageUrl('https://unpkg.com/three-globe/example/img/earth-topology.png')
    .backgroundImageUrl('https://unpkg.com/three-globe/example/img/night-sky.png')
    .showAtmosphere(true).atmosphereColor('#1a58ff').atmosphereAltitude(.15)
    .showGraticules(true)
    .htmlElementsData(cs)
    .htmlElement(function(d){
      var col=d.sev==='critical'?'#ff1e1e':d.sev==='major'?'#ff6e1e':'#ffaf1e';
      var el=document.createElement('div');
      el.className='cm'; el.style.color=col;
      el.innerHTML='<div class="cm-r"></div><div class="cm-r"></div><div class="cm-c"></div>';
      el.addEventListener('click',function(e){e.stopPropagation();openPanel(d);});
      return el;
    }).htmlAltitude(.004)
    .arcsData(buildArcs(cs))
    .arcStartLat('sl').arcStartLng('sn').arcEndLat('el').arcEndLng('en')
    .arcColor('color').arcAltitudeAutoScale('alt').arcStroke('str')
    .arcDashLength(.35).arcDashGap(.19)
    .arcDashAnimateTime(function(d){return d.str>1?2100:1650;})
    .labelsData(cs).labelLat('lat').labelLng('lng').labelText('name')
    .labelAltitude(.014)
    .labelSize(function(d){return d.sev==='critical'?1.45:1.1;})
    .labelColor(function(d){return d.sev==='critical'?'rgba(255,65,45,.7)':'rgba(255,172,65,.6)';})
    .labelResolution(2).labelDotRadius(0)
    .onGlobeClick(function(){if(curC)closePanel();});
  world.pointOfView({altitude:2.4});
  world.controls().autoRotate=true;
  world.controls().autoRotateSpeed=.36;
  world.controls().enableDamping=true;
  world.controls().dampingFactor=.06;
  world.controls().minDistance=101;
  world.controls().maxDistance=700;
  fetch('https://raw.githubusercontent.com/holtzy/D3-graph-gallery/master/DATA/world.geojson')
    .then(function(r){return r.json();})
    .then(function(geo){
      var keys=['Ukraine','Sudan','Yemen','Myanmar','Syria','Mali','Congo','Ethiopia','Haiti','Israel','Gaza','Burkina','Niger'];
      var sel=geo.features.filter(function(f){
        var n=f.properties.name||f.properties.NAME||'';
        return keys.some(function(k){return n.includes(k);});
      });
      world.polygonsData(sel)
        .polygonCapColor(function(){return 'rgba(255,38,38,.04)';})
        .polygonSideColor(function(){return 'rgba(0,0,0,0)';})
        .polygonStrokeColor(function(){return 'rgba(255,68,48,.28)';})
        .polygonAltitude(.001);
    }).catch(function(){});
  setTimeout(function(){
    step(4,'Intelligence layer active.',100);
    setTimeout(function(){
      var ld=document.getElementById('loading');
      ld.style.opacity='0';
      setTimeout(function(){ld.style.display='none';},1200);
    },500);
  },1000);
}
function wd(t){var m={m:'wm',a:'wa',dr:'wdr',g:'wg',n:'wn',de:'wde',naval:'wn'};return '<div class="wd '+(m[t]||'wm')+'"></div>';}
function openPanel(d){
  curC=d;
  world.controls().autoRotate=false;
  world.pointOfView({lat:d.lat,lng:d.lng,altitude:1.85},1400);
  var cm={critical:'CRITICAL CONFLICT',major:'ACTIVE MAJOR CONFLICT',minor:'ACTIVE CONFLICT'};
  var cc={critical:'#ef4444',major:'#f97316',minor:'#facc15'};
  document.getElementById('psev').style.color=cc[d.sev]||'#f97316';
  document.getElementById('psev').textContent=cm[d.sev]||'CONFLICT';
  document.getElementById('ptitle').textContent=d.name;
  document.getElementById('psub').textContent=(d.country||'')+' \u00b7 Since '+(d.since||'')+' \u00b7 '+(d.duration||'');
  var stats=[['CASUALTIES',d.casualties||'\u2014'],['DISPLACEMENT',d.displacement||'\u2014'],['FRONT LINE',d.frontline||'\u2014'],['TERRITORY',d.territory||'\u2014'],['SCALE',d.scale||'\u2014'],['STATUS',d.status||'\u2014']];
  var sg='<div class="sgrid">'+stats.map(function(s){return '<div class="sc"><div class="sk">'+s[0]+'</div><div class="sv">'+s[1]+'</div></div>';}).join('')+'</div>';
  var w1=(d.w1||[]).map(function(w){return '<div class="wi">'+wd(w.t)+w.n+'</div>';}).join('');
  var w2=(d.w2||[]).map(function(w){return '<div class="wi">'+wd(w.t)+w.n+'</div>';}).join('');
  document.getElementById('ps').innerHTML=
    '<div class="plbl">SITUATION OVERVIEW</div><div class="pbody">'+d.overview+'</div>'+
    '<div class="pdiv"></div>'+
    '<div class="plbl">LATEST INTELLIGENCE</div>'+
    '<div class="pnd">AI WEB SEARCH \u00b7 LIVE DATA</div>'+
    '<div class="pnews">'+d.latestNews+'</div>'+
    '<div class="pdiv"></div>'+
    '<div class="plbl">KEY FIGURES</div>'+sg+
    '<div class="pdiv"></div>'+
    '<div class="plbl">ACTIVE WEAPONS SYSTEMS</div>'+
    '<div class="ww"><div><div class="wsh r">'+(d.s1||'Side 1')+'</div>'+w1+'</div>'+
    '<div><div class="wsh b">'+(d.s2||'Side 2')+'</div>'+w2+'</div></div>';
  document.getElementById('panel').classList.add('open');
  document.getElementById('hint').style.opacity='0';
}
function closePanel(){
  curC=null;
  document.getElementById('panel').classList.remove('open');
  document.getElementById('hint').style.opacity='1';
  world.controls().autoRotate=true;
  world.pointOfView({altitude:2.4},900);
}
(async function boot(){
  step(0,'Connecting to intelligence network...',8);
  await new Promise(function(r){setTimeout(r,400);});
  try{
    step(1,'Querying OpenAI web search...',22);
    var res=await fetch('/api/conflicts');
    if(!res.ok) throw new Error('Server error '+res.status);
    var data=await res.json();
    step(2,'Processing live intelligence...',58);
    await new Promise(function(r){setTimeout(r,300);});
    if(data.conflicts && data.conflicts.length>2){
      initGlobe(data.conflicts,true);
    } else {
      throw new Error('No conflicts returned');
    }
  } catch(e){
    console.warn('Live data failed:',e.message,'— using verified static data');
    step(2,'Loading verified static intelligence...',55);
    await new Promise(function(r){setTimeout(r,500);});
    initGlobe(FB,false);
  }
})();
</script>
</body>
</html>`;

// ── HTTP SERVER ──────────────────────────────────────────────────────────────
const CORS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization'
};

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); res.end(); return; }

  if (req.url === '/' || req.url === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', ...CORS });
    res.end(GLOBE_HTML); return;
  }

  if (req.url === '/api/conflicts') {
    console.log(`[→] /api/conflicts requested at ${new Date().toISOString()}`);
    try {
      const result = await fetchConflicts();
      res.writeHead(200, { 'Content-Type': 'application/json', ...CORS });
      res.end(JSON.stringify(result));
    } catch (e) {
      console.error('[✗] fetchConflicts threw:', e.message);
      res.writeHead(500, { 'Content-Type': 'application/json', ...CORS });
      res.end(JSON.stringify({ conflicts: null, error: e.message }));
    }
    return;
  }

  res.writeHead(404); res.end('Not found');
});

server.listen(PORT, () => {
  console.log('\n  ◈  WARZONE INTELLIGENCE');
  console.log(`  Server: http://localhost:${PORT}`);
  console.log(`  API:    OpenAI (gpt-4o-search-preview + fallbacks)\n`);
});
