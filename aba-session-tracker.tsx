import { useState, useMemo } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from "recharts";

// All 16 sessions explicitly listed — no date generation
const SESSION_LIST = [
  { dateStr:"2026-04-20", label:"20 Apr", phase:"pre",  isConcerta:false, isMakeup:false },
  { dateStr:"2026-04-21", label:"21 Apr", phase:"pre",  isConcerta:false, isMakeup:true  },
  { dateStr:"2026-04-24", label:"24 Apr", phase:"pre",  isConcerta:false, isMakeup:false },
  { dateStr:"2026-04-27", label:"27 Apr", phase:"pre",  isConcerta:false, isMakeup:false },
  { dateStr:"2026-04-29", label:"29 Apr", phase:"pre",  isConcerta:false, isMakeup:false },
  { dateStr:"2026-04-30", label:"30 Apr", phase:"pre",  isConcerta:false, isMakeup:false },
  { dateStr:"2026-05-01", label:"01 May", phase:"pre",  isConcerta:false, isMakeup:false },
  { dateStr:"2026-05-04", label:"04 May", phase:"pre",  isConcerta:false, isMakeup:false },
  { dateStr:"2026-05-06", label:"06 May", phase:"pre",  isConcerta:false, isMakeup:false },
  { dateStr:"2026-05-07", label:"07 May", phase:"pre",  isConcerta:false, isMakeup:false },
  { dateStr:"2026-05-08", label:"08 May", phase:"pre",  isConcerta:false, isMakeup:false },
  { dateStr:"2026-05-11", label:"11 May", phase:"post", isConcerta:true,  isMakeup:false },
  { dateStr:"2026-05-13", label:"13 May", phase:"post", isConcerta:false, isMakeup:false },
  { dateStr:"2026-05-14", label:"14 May", phase:"post", isConcerta:false, isMakeup:false },
  { dateStr:"2026-05-15", label:"15 May", phase:"post", isConcerta:false, isMakeup:false },
  { dateStr:"2026-05-18", label:"18 May", phase:"post", isConcerta:false, isMakeup:false },
];

const ANCHOR_IDX   = SESSION_LIST.findIndex(d => d.phase === "post"); // 11
const CONCERTA_IDX = SESSION_LIST.findIndex(d => d.isConcerta);       // 10

const BEH = [
  { key:"pb", label:"Problem Behavior", short:"PB", color:"#e05252" },
  { key:"st", label:"Stimming",         short:"ST", color:"#f0a500" },
  { key:"eb", label:"Escape Behavior",  short:"EB", color:"#5b8dee" },
];

const ANT  = ["Demand presented","Preferred item removed","Transition required","Peer interaction","Sensory trigger","Unstructured time","Other"];
const CONS = ["Escape from demand","Access to item","Attention received","Sensory stimulation","No consequence","Redirection","Other"];

// Pre-verified values. dur = decimal minutes (4dp). EB "" = not yet tracked.
// pb/st/eb: { count, dur, abcs }
const SEED = {
  "2026-04-20": { pb:{count:"0",dur:"0"},      st:{count:"4",dur:"2.4167"},  eb:{count:"",dur:""},      notes:"" },
  "2026-04-21": { pb:{count:"0",dur:"0"},      st:{count:"2",dur:"1.5000"},  eb:{count:"",dur:""},      notes:"Makeup session (Tue — exceptional)" },
  "2026-04-24": { pb:{count:"1",dur:"0.2500"}, st:{count:"3",dur:"0.6667"},  eb:{count:"",dur:""},      notes:"" },
  "2026-04-27": { pb:{count:"2",dur:"4.0000"}, st:{count:"3",dur:"1.5000"},  eb:{count:"",dur:""},      notes:"" },
  "2026-04-29": { pb:{count:"1",dur:"1.0000"}, st:{count:"8",dur:"4.6667"},  eb:{count:"",dur:""},      notes:"" },
  "2026-04-30": { pb:{count:"0",dur:"0"},      st:{count:"2",dur:"2.9167"},  eb:{count:"2",dur:"2.7000"}, notes:"" },
  "2026-05-01": { pb:{count:"0",dur:"0"},      st:{count:"1",dur:"0.3333"},  eb:{count:"1",dur:"0.5833"}, notes:"" },
  "2026-05-04": { pb:{count:"2",dur:"0.7500"}, st:{count:"5",dur:"2.6167"},  eb:{count:"3",dur:"1.5000"}, notes:"" },
  "2026-05-06": { pb:{count:"1",dur:"0.1667"}, st:{count:"3",dur:"1.6667"},  eb:{count:"2",dur:"1.1667"}, notes:"" },
  "2026-05-07": { pb:{count:"1",dur:"0.4167"}, st:{count:"4",dur:"2.0000"},  eb:{count:"1",dur:"0.3333"}, notes:"" },
  "2026-05-08": { pb:{count:"0",dur:"0"},      st:{count:"1",dur:"0.0833"},  eb:{count:"0",dur:"0"},    notes:"" },
  "2026-05-11": { pb:{count:"1",dur:"0.5000"}, st:{count:"7",dur:"5.2000"},  eb:{count:"2",dur:"0.6667"}, notes:"Concerta commenced" },
  "2026-05-13": { pb:{count:"0",dur:"0"},      st:{count:"4",dur:"2.1667"},  eb:{count:"1",dur:"0.3333"}, notes:"" },
  "2026-05-14": { pb:{count:"1",dur:"1.0000"}, st:{count:"5",dur:"2.3833"},  eb:{count:"2",dur:"1.0833"}, notes:"" },
  "2026-05-15": { pb:{count:"0",dur:"0"},      st:{count:"2",dur:"1.0833"},  eb:{count:"0",dur:"0"},    notes:"" },
  "2026-05-18": { pb:{count:"3",dur:"5.5000"}, st:{count:"2",dur:"0.7833"},  eb:{count:"1",dur:"0.2000"}, notes:"" },
};

// Build mutable store from seed
const store = {};
SESSION_LIST.forEach(d => {
  const s = SEED[d.dateStr];
  store[d.dateStr] = {
    pb: { count:s.pb.count, dur:s.pb.dur, abcs:[] },
    st: { count:s.st.count, dur:s.st.dur, abcs:[] },
    eb: { count:s.eb.count, dur:s.eb.dur, abcs:[] },
    notes: s.notes,
  };
});

// ── ABC Modal ─────────────────────────────────────────────────────────────────
function ABCModal({ dateStr, bkey, blabel, onClose }) {
  const [rows, setRows] = useState(() => JSON.parse(JSON.stringify(store[dateStr][bkey].abcs)));
  const add    = () => setRows(r => [...r, {antecedent:"",behavior:"",consequence:""}]);
  const remove = i  => setRows(r => r.filter((_,j) => j!==i));
  const upd    = (i,f,v) => setRows(r => { const n=[...r]; n[i]={...n[i],[f]:v}; return n; });
  const save   = () => { store[dateStr][bkey].abcs = JSON.parse(JSON.stringify(rows)); onClose(); };
  return (
    <div style={{position:"fixed",inset:0,background:"rgba(8,11,18,.93)",zIndex:999,display:"flex",alignItems:"center",justifyContent:"center",padding:"1rem"}}>
      <div style={{background:"#111827",border:"1px solid #1f2d42",borderRadius:14,padding:"1.6rem",width:"100%",maxWidth:680,maxHeight:"85vh",overflowY:"auto",boxShadow:"0 32px 80px rgba(0,0,0,.8)"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"1.2rem"}}>
          <span style={{fontFamily:"'Playfair Display',serif",color:"#e8eaf0",fontSize:"1.05rem"}}>ABC Log — {blabel}</span>
          <button onClick={onClose} style={{background:"none",border:"none",color:"#6b7a99",fontSize:"1.2rem",cursor:"pointer"}}>✕</button>
        </div>
        {rows.map((row,i) => (
          <div key={i} style={{background:"#0d1117",border:"1px solid #1e2738",borderRadius:8,padding:"0.9rem",marginBottom:"0.7rem"}}>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:"0.6rem"}}>
              {[{f:"antecedent",label:"Antecedent",opts:ANT},{f:"behavior",label:"Behaviour",opts:null},{f:"consequence",label:"Consequence",opts:CONS}].map(({f,label,opts})=>(
                <div key={f}>
                  <div style={{color:"#4e5f7a",fontSize:"0.65rem",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:4}}>{label}</div>
                  {opts
                    ? <select value={row[f]} onChange={e=>upd(i,f,e.target.value)} style={{width:"100%",background:"#111827",border:"1px solid #2a3344",color:"#c8cfe0",borderRadius:6,padding:"0.38rem 0.5rem",fontSize:"0.8rem"}}>
                        <option value="">— select —</option>
                        {opts.map(o=><option key={o} value={o}>{o}</option>)}
                      </select>
                    : <input value={row[f]} onChange={e=>upd(i,f,e.target.value)} placeholder="Describe…" style={{width:"100%",background:"#111827",border:"1px solid #2a3344",color:"#c8cfe0",borderRadius:6,padding:"0.38rem 0.5rem",fontSize:"0.8rem",boxSizing:"border-box"}}/>
                  }
                </div>
              ))}
            </div>
            <button onClick={()=>remove(i)} style={{marginTop:"0.5rem",background:"none",border:"none",color:"#4e5f7a",cursor:"pointer",fontSize:"0.72rem"}}>Remove</button>
          </div>
        ))}
        <button onClick={add} style={{width:"100%",padding:"0.5rem",background:"transparent",border:"1px dashed #2a3344",color:"#5b8dee",borderRadius:8,cursor:"pointer",fontSize:"0.82rem",marginTop:"0.3rem"}}>+ Add entry</button>
        <div style={{display:"flex",gap:"0.7rem",marginTop:"1.1rem",justifyContent:"flex-end"}}>
          <button onClick={onClose} style={{padding:"0.45rem 1.1rem",background:"transparent",border:"1px solid #2a3344",color:"#6b7a99",borderRadius:8,cursor:"pointer"}}>Cancel</button>
          <button onClick={save} style={{padding:"0.45rem 1.3rem",background:"#5b8dee",border:"none",color:"#fff",borderRadius:8,cursor:"pointer",fontWeight:600}}>Save</button>
        </div>
      </div>
    </div>
  );
}

function CTip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{background:"#111827",border:"1px solid #1f2d42",borderRadius:8,padding:"0.7rem 1rem",fontSize:"0.78rem"}}>
      <div style={{color:"#e8eaf0",fontWeight:600,marginBottom:"0.4rem"}}>{label}</div>
      {payload.map(p=><div key={p.dataKey} style={{color:p.color,marginBottom:2}}>{p.name}: <strong>{p.value}</strong></div>)}
    </div>
  );
}

const TH = (ac) => ({padding:"0.4rem 0.5rem",textAlign:"center",color:"#4e5f7a",fontWeight:600,fontSize:"0.64rem",textTransform:"uppercase",letterSpacing:"0.05em",borderBottom:"1px solid #131c2b",whiteSpace:"nowrap",borderLeft:ac?`2px solid ${ac}22`:"none"});
const TD = () => ({padding:"0.28rem 0.4rem",textAlign:"center",borderBottom:"1px solid #0d1117"});
const CI = (col) => ({width:52,background:"transparent",border:"1px solid transparent",borderRadius:5,padding:"0.2rem 0.28rem",fontSize:"0.76rem",textAlign:"center",outline:"none",color:col||"#c8cfe0"});

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [, tick] = useState(0);
  const refresh = () => tick(n => n+1);
  const [abc, setAbc]     = useState(null);
  const [chart, setChart] = useState("count");

  const upCell = (ds,bk,f,v) => { store[ds][bk][f]=v; refresh(); };
  const upNote = (ds,v)      => { store[ds].notes=v;   refresh(); };

  const chartData = useMemo(() => SESSION_LIST.map(d => {
    const s = store[d.dateStr];
    const f = chart === "count" ? "count" : "dur";
    return {
      name: d.label + (d.isMakeup ? "*" : ""),
      "Problem Behavior": parseFloat(s.pb[f]) || 0,
      "Stimming":         parseFloat(s.st[f]) || 0,
      "Escape Behavior":  parseFloat(s.eb[f]) || 0,
    };
  }), [tick, chart]);

  const stats = BEH.map(b => {
    const counts  = SESSION_LIST.map(d => parseFloat(store[d.dateStr][b.key].count)||0);
    const durs    = SESSION_LIST.map(d => parseFloat(store[d.dateStr][b.key].dur)||0);
    const preC    = counts.slice(0, ANCHOR_IDX);
    const postC   = counts.slice(ANCHOR_IDX);
    const total   = counts.reduce((a,c)=>a+c,0);
    const totDur  = durs.reduce((a,c)=>a+c,0).toFixed(2);
    const preAvg  = preC.length  ? (preC.reduce((a,c)=>a+c,0)/preC.length).toFixed(1) : "—";
    const postAvg = postC.length ? (postC.reduce((a,c)=>a+c,0)/postC.length).toFixed(1) : "—";
    const trend   = preAvg!=="—"&&postAvg!=="—" ? parseFloat(postAvg)<parseFloat(preAvg)?"↓":parseFloat(postAvg)>parseFloat(preAvg)?"↑":"→" : "";
    const tCol    = trend==="↓"?"#2d7a4f":trend==="↑"?"#e05252":"#6b7a99";
    return {...b, total, totDur, preAvg, postAvg, trend, tCol};
  });

  const cLabel = SESSION_LIST[CONCERTA_IDX]?.label;
  const aLabel = SESSION_LIST[ANCHOR_IDX]?.label;

  return (
    <div style={{minHeight:"100vh",background:"#080b12",fontFamily:"'DM Sans',sans-serif",color:"#c8cfe0"}}>
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=DM+Sans:wght@300;400;500;600&display=swap" rel="stylesheet"/>

      {/* Header */}
      <div style={{padding:"1.2rem 1.8rem 0.9rem",borderBottom:"1px solid #131c2b",background:"linear-gradient(180deg,#0d1220,#080b12)",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:"0.8rem"}}>
        <div>
          <div style={{fontFamily:"'Playfair Display',serif",fontSize:"1.4rem",color:"#e8eaf0",letterSpacing:"-0.01em"}}>ABA Session Record</div>
          <div style={{color:"#3d4f6a",fontSize:"0.68rem",marginTop:2,textTransform:"uppercase",letterSpacing:"0.07em"}}>
            20 Apr – 18 May 2026 · Mon / Wed / Thu / Fri · 16:00–18:00 · 16 sessions
          </div>
        </div>
        <div style={{display:"flex",gap:"0.6rem",flexWrap:"wrap",justifyContent:"flex-end"}}>
          <div style={{display:"flex",alignItems:"center",gap:"0.5rem",background:"#1a0e2a",border:"1px solid #6b3fa044",borderRadius:10,padding:"0.5rem 0.9rem"}}>
            <div style={{width:8,height:8,borderRadius:"50%",background:"#a855f7"}}/>
            <div>
              <div style={{color:"#a855f7",fontSize:"0.7rem",fontWeight:600}}>Concerta commenced</div>
              <div style={{color:"#6b3fa0",fontSize:"0.63rem"}}>11 May 2026</div>
            </div>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:"0.5rem",background:"#0e1a14",border:"1px solid #2d7a4f44",borderRadius:10,padding:"0.5rem 0.9rem"}}>
            <div style={{width:8,height:8,borderRadius:"50%",background:"#2d7a4f"}}/>
            <div>
              <div style={{color:"#2d7a4f",fontSize:"0.7rem",fontWeight:600}}>Makeup session</div>
              <div style={{color:"#1e4f33",fontSize:"0.63rem"}}>21 Apr 2026 (Tue)</div>
            </div>
          </div>
        </div>
      </div>

      <div style={{padding:"1.1rem 1.8rem",display:"flex",flexDirection:"column",gap:"1.1rem"}}>

        {/* Stat chips */}
        <div style={{display:"flex",gap:"0.7rem",flexWrap:"wrap"}}>
          {stats.map(s => (
            <div key={s.key} style={{background:"#0d1117",border:`1px solid ${s.color}33`,borderLeft:`3px solid ${s.color}`,borderRadius:10,padding:"0.65rem 1rem",flex:1,minWidth:200}}>
              <div style={{color:s.color,fontSize:"0.7rem",fontWeight:600,marginBottom:7}}>{s.label}</div>
              <div style={{display:"flex",gap:"0.9rem",alignItems:"center",flexWrap:"wrap"}}>
                <div><div style={{color:"#e8eaf0",fontSize:"1.25rem",fontWeight:700,fontFamily:"'Playfair Display',serif",lineHeight:1}}>{s.total}</div><div style={{color:"#3d4f6a",fontSize:"0.57rem",textTransform:"uppercase"}}>total</div></div>
                <div style={{width:1,height:30,background:"#1e2738"}}/>
                <div><div style={{color:"#f0a500",fontSize:"0.9rem",fontWeight:600}}>{s.preAvg}</div><div style={{color:"#3d4f6a",fontSize:"0.57rem",textTransform:"uppercase"}}>pre avg</div></div>
                <div style={{fontSize:"1.2rem",color:s.tCol,fontWeight:700}}>{s.trend}</div>
                <div><div style={{color:"#5b8dee",fontSize:"0.9rem",fontWeight:600}}>{s.postAvg}</div><div style={{color:"#3d4f6a",fontSize:"0.57rem",textTransform:"uppercase"}}>post avg</div></div>
                <div style={{width:1,height:30,background:"#1e2738"}}/>
                <div><div style={{color:"#e8eaf0",fontSize:"0.9rem",fontWeight:600}}>{s.totDur}m</div><div style={{color:"#3d4f6a",fontSize:"0.57rem",textTransform:"uppercase"}}>total dur</div></div>
              </div>
            </div>
          ))}
        </div>

        {/* Main grid: table left, charts right */}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"1.1rem",alignItems:"start"}}>

          {/* Table */}
          <div style={{background:"#0d1117",border:"1px solid #1e2738",borderRadius:12,overflow:"hidden"}}>
            <div style={{padding:"0.8rem 1rem 0.55rem",fontFamily:"'Playfair Display',serif",color:"#e8eaf0",fontSize:"0.9rem",borderBottom:"1px solid #131c2b",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <span>Session Data</span>
              <span style={{fontSize:"0.61rem",color:"#3d4f6a",fontFamily:"'DM Sans',sans-serif",textTransform:"uppercase",letterSpacing:"0.06em"}}>editable · * = makeup</span>
            </div>
            <div style={{overflowX:"auto"}}>
              <table style={{width:"100%",borderCollapse:"collapse",fontSize:"0.74rem"}}>
                <thead>
                  <tr style={{background:"#080b12"}}>
                    <th style={TH()}>Date</th>
                    <th style={TH()}>Ph.</th>
                    {BEH.map(b => [
                      <th key={b.key+"c"} style={TH(b.color)}><span style={{color:b.color}}>{b.short}</span><br/><span style={{color:"#3d4f6a",fontWeight:400,fontSize:"0.57rem"}}>freq</span></th>,
                      <th key={b.key+"d"} style={TH(b.color)}><span style={{color:b.color}}>{b.short}</span><br/><span style={{color:"#3d4f6a",fontWeight:400,fontSize:"0.57rem"}}>dur(m)</span></th>,
                      <th key={b.key+"a"} style={TH(b.color)}><span style={{color:b.color}}>{b.short}</span><br/><span style={{color:"#3d4f6a",fontWeight:400,fontSize:"0.57rem"}}>ABC</span></th>,
                    ])}
                    <th style={TH()}>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {SESSION_LIST.map((d,i) => {
                    const row    = store[d.dateStr];
                    const isPost = d.phase === "post";
                    const isCon  = d.isConcerta;
                    const isMU   = d.isMakeup;
                    const bg = isCon?"#1a0e2a":isMU?"#0b1a10":i%2===0?"transparent":"#0a0d14";
                    const bt = isCon?"2px solid #a855f744":i===ANCHOR_IDX?"2px solid #5b8dee33":"none";
                    return (
                      <tr key={d.dateStr} style={{background:bg,borderTop:bt}}>
                        <td style={TD()}>
                          <span style={{color:isCon?"#a855f7":isMU?"#2d7a4f":isPost?"#a0b8d8":"#8a9ab0",fontWeight:isCon||isMU?700:isPost?500:400,fontSize:"0.73rem"}}>
                            {d.label}{isMU?"*":""}
                          </span>
                          {isCon && <div style={{fontSize:"0.52rem",color:"#a855f7",lineHeight:1.3}}>💊</div>}
                          {isMU  && <div style={{fontSize:"0.52rem",color:"#2d7a4f",lineHeight:1.3}}>makeup</div>}
                        </td>
                        <td style={TD()}>
                          <span style={{fontSize:"0.58rem",padding:"0.1rem 0.32rem",borderRadius:10,background:isPost?"#0e1e35":"#1a1200",color:isPost?"#5b8dee":"#f0a500"}}>
                            {isPost?"post":"pre"}
                          </span>
                        </td>
                        {BEH.map(b => [
                          <td key={b.key+"c"} style={TD()}>
                            <input type="number" min="0"
                              value={row[b.key].count}
                              onChange={e=>upCell(d.dateStr,b.key,"count",e.target.value)}
                              style={CI(row[b.key].count!==""&&parseFloat(row[b.key].count)>0?b.color:"#3a4a5a")}
                              placeholder="—"/>
                          </td>,
                          <td key={b.key+"d"} style={TD()}>
                            <input type="number" min="0" step="0.0001"
                              value={row[b.key].dur}
                              onChange={e=>upCell(d.dateStr,b.key,"dur",e.target.value)}
                              style={CI(row[b.key].dur!==""&&parseFloat(row[b.key].dur)>0?"#8899bb":"#3a4a5a")}
                              placeholder="—"/>
                          </td>,
                          <td key={b.key+"a"} style={TD()}>
                            <button onClick={()=>setAbc({dateStr:d.dateStr,bkey:b.key,blabel:b.label})}
                              style={{background:row[b.key].abcs.length?`${b.color}22`:"transparent",border:`1px solid ${row[b.key].abcs.length?b.color+"55":"#1e2738"}`,color:row[b.key].abcs.length?b.color:"#2a3344",borderRadius:5,padding:"0.12rem 0.36rem",cursor:"pointer",fontSize:"0.65rem"}}>
                              {row[b.key].abcs.length||"+"}
                            </button>
                          </td>,
                        ])}
                        <td style={TD()}>
                          <input value={row.notes}
                            onChange={e=>upNote(d.dateStr,e.target.value)}
                            placeholder="—"
                            style={{...CI(),width:86,color:row.notes?isCon?"#a855f7":isMU?"#2d7a4f":"#7a8a9a":"#3a4a5a",fontSize:"0.67rem"}}/>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Charts column */}
          <div style={{display:"flex",flexDirection:"column",gap:"1rem"}}>

            {/* Line chart */}
            <div style={{background:"#0d1117",border:"1px solid #1e2738",borderRadius:12,padding:"1rem 1.1rem"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"0.9rem"}}>
                <span style={{fontFamily:"'Playfair Display',serif",color:"#e8eaf0",fontSize:"0.9rem"}}>
                  {chart==="count"?"Frequency Over Time":"Duration Over Time (mins)"}
                </span>
                <div style={{display:"flex",gap:"0.35rem"}}>
                  {[{v:"count",l:"Count"},{v:"dur",l:"Duration"}].map(({v,l})=>(
                    <button key={v} onClick={()=>setChart(v)}
                      style={{padding:"0.22rem 0.65rem",fontSize:"0.69rem",background:chart===v?"#1a2a4a":"transparent",border:`1px solid ${chart===v?"#5b8dee":"#1e2738"}`,color:chart===v?"#5b8dee":"#4e5f7a",borderRadius:20,cursor:"pointer"}}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={chartData} margin={{top:5,right:10,left:-15,bottom:14}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#131c2b"/>
                  <XAxis dataKey="name" tick={{fill:"#3d4f6a",fontSize:9}} interval={0} angle={-40} textAnchor="end" height={46}/>
                  <YAxis tick={{fill:"#3d4f6a",fontSize:9}}/>
                  <Tooltip content={<CTip/>}/>
                  <Legend wrapperStyle={{color:"#4e5f7a",fontSize:"0.72rem"}}/>
                  {cLabel && <ReferenceLine x={cLabel} stroke="#a855f7aa" strokeDasharray="4 3" label={{value:"💊 Concerta",fill:"#a855f7",fontSize:8,position:"insideTopLeft"}}/>}
                  {aLabel && aLabel!==cLabel && <ReferenceLine x={aLabel} stroke="#5b8dee55" strokeDasharray="4 3" label={{value:"11 May",fill:"#5b8dee99",fontSize:8,position:"insideTopRight"}}/>}
                  <Line type="monotone" dataKey="Problem Behavior" stroke="#e05252" strokeWidth={2} dot={{r:2.5,fill:"#e05252"}} activeDot={{r:5}} connectNulls/>
                  <Line type="monotone" dataKey="Stimming"         stroke="#f0a500" strokeWidth={2} dot={{r:2.5,fill:"#f0a500"}} activeDot={{r:5}} connectNulls/>
                  <Line type="monotone" dataKey="Escape Behavior"  stroke="#5b8dee" strokeWidth={2} dot={{r:2.5,fill:"#5b8dee"}} activeDot={{r:5}} connectNulls/>
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Pre/post comparison cards */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:"0.65rem"}}>
              {stats.map(s => (
                <div key={s.key} style={{background:"#0d1117",border:`1px solid ${s.color}22`,borderTop:`2px solid ${s.color}`,borderRadius:10,padding:"0.75rem 0.85rem"}}>
                  <div style={{color:s.color,fontSize:"0.67rem",fontWeight:600,marginBottom:8}}>{s.short} avg/session</div>
                  <div style={{display:"flex",flexDirection:"column",gap:5}}>
                    <div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:"#f0a500",fontSize:"0.62rem"}}>Pre</span><span style={{color:"#c8cfe0",fontWeight:600}}>{s.preAvg}</span></div>
                    <div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:"#5b8dee",fontSize:"0.62rem"}}>Post</span><span style={{color:"#c8cfe0",fontWeight:600}}>{s.postAvg}</span></div>
                    <div style={{textAlign:"center",fontSize:"1.15rem",color:s.tCol,fontWeight:700,marginTop:2}}>{s.trend}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Legend */}
            <div style={{background:"#0d1117",border:"1px solid #1e2738",borderRadius:10,padding:"0.75rem 1rem",fontSize:"0.69rem",color:"#4e5f7a"}}>
              <div style={{display:"flex",gap:"1.2rem",flexWrap:"wrap",marginBottom:5}}>
                <span><span style={{color:"#f0a500",fontWeight:600}}>PRE</span> 20 Apr – 08 May · {ANCHOR_IDX} sessions</span>
                <span><span style={{color:"#5b8dee",fontWeight:600}}>POST</span> 11 May – 18 May · {SESSION_LIST.length - ANCHOR_IDX} sessions</span>
              </div>
              <div style={{color:"#a855f7",marginBottom:3}}>💊 <strong>Concerta commenced 11 May 2026</strong> — purple dashed line</div>
              <div style={{color:"#2d7a4f",marginBottom:3}}>* <strong>21 Apr — exceptional Tuesday makeup session</strong></div>
              <div style={{color:"#2a3344",fontSize:"0.63rem"}}>Durations stored as decimal minutes. "–" for EB on 20–29 Apr = not yet tracked.</div>
            </div>
          </div>
        </div>
      </div>

      <div style={{padding:"0.9rem 1.8rem",color:"#1e2738",fontSize:"0.65rem",borderTop:"1px solid #0d1117",textAlign:"center"}}>
        Confidential clinical record · For authorised clinical and supervisory use only
      </div>

      {abc && <ABCModal dateStr={abc.dateStr} bkey={abc.bkey} blabel={abc.blabel} onClose={()=>{setAbc(null);refresh();}}/>}
    </div>
  );
}
