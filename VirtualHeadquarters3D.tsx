import { Canvas } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import { useMemo } from 'react';
import type { Agent } from './agentRegistry';

type Floor = { number:number; name:string; divisions:string[]; description:string };
type Props = { agents:Agent[]; sharedAgents:string[]; selectedFloor:number; onSelectFloor:(floor:number)=>void };

const floors:Floor[] = [
  {number:1,name:'Executive Headquarters',divisions:['Kantor Pusat'],description:'Kantor Founder, AI Central, ruang direksi, dan koordinasi perusahaan.'},
  {number:2,name:'Digital Services',divisions:['Digital Services'],description:'Web Studio AI, Media Studio AI, dan solusi digital untuk pendidikan.'},
  {number:3,name:'Technology & Engineering',divisions:['Technology'],description:'Automation, AI Systems, cloud operations, serta infrastruktur teknologi.'},
  {number:4,name:'Commercial Division',divisions:['Commercial'],description:'Sales, konsultasi bisnis, perdagangan digital, dan hubungan pelanggan.'},
  {number:5,name:'Products & Business Ventures',divisions:['Product','Business Ventures'],description:'SaaS, properti, F&B, mobilitas, dan pengembangan unit usaha.'},
  {number:6,name:'Knowledge & Intelligence',divisions:['Knowledge'],description:'Academy, dokumentasi, riset, quality assurance, finance, dan keamanan.'},
];

function floorForDivision(division:string) {
  if (division === 'Kantor Pusat') return 1;
  if (division === 'Digital Services') return 2;
  if (division === 'Technology') return 3;
  if (division === 'Commercial') return 4;
  if (division === 'Product' || division === 'Business Ventures') return 5;
  return 6;
}

function AgentAvatar({position,index}:{position:[number,number,number];index:number}) {
  const bodyColors = ['#5ed6c3','#72a9f2','#d8b477','#9a8be7'];
  return <group position={position}>
    <mesh position={[0,0.2,0]} castShadow>
      <cylinderGeometry args={[0.105,0.14,0.34,12]}/>
      <meshStandardMaterial color={bodyColors[index%bodyColors.length]} metalness={0.34} roughness={0.38}/>
    </mesh>
    <mesh position={[0,0.46,0]} castShadow>
      <sphereGeometry args={[0.115,16,12]}/>
      <meshStandardMaterial color="#e9c8a9" roughness={0.7}/>
    </mesh>
    <mesh position={[0,0.47,0.105]}>
      <sphereGeometry args={[0.018,8,8]}/>
      <meshBasicMaterial color="#10233b"/>
    </mesh>
  </group>;
}

function OfficeFloor({floor,agents,selected,onSelect}:{floor:Floor;agents:Agent[];selected:number;onSelect:(n:number)=>void}) {
  const isSelected = selected === floor.number;
  const y = (floor.number-1)*1.42-3.55;
  const deskPositions:[[number,number,number],[number,number,number],[number,number,number],[number,number,number]] = [
    [-1.65,0.12,-0.72],[ -0.55,0.12,-0.72],[0.55,0.12,0.72],[1.65,0.12,0.72]
  ];
  return <group position={[0,y,0]}>
    <mesh position={[0,0,0]} receiveShadow onClick={()=>onSelect(floor.number)}>
      <boxGeometry args={[6.5,0.13,4.65]}/>
      <meshStandardMaterial color={isSelected?'#65b5e9':'#29445f'} metalness={0.5} roughness={0.36}/>
    </mesh>
    <mesh position={[0,0.58,-2.24]} onClick={()=>onSelect(floor.number)}>
      <boxGeometry args={[6.35,1.14,0.08]}/>
      <meshPhysicalMaterial color={isSelected?'#7acaff':'#5e9cbd'} transparent opacity={0.34} roughness={0.18} metalness={0.3}/>
    </mesh>
    <mesh position={[-3.18,0.58,0]}>
      <boxGeometry args={[0.08,1.14,4.45]}/>
      <meshPhysicalMaterial color="#6eabc7" transparent opacity={0.3} roughness={0.2}/>
    </mesh>
    <mesh position={[3.18,0.58,0]}>
      <boxGeometry args={[0.08,1.14,4.45]}/>
      <meshPhysicalMaterial color="#6eabc7" transparent opacity={0.3} roughness={0.2}/>
    </mesh>
    <mesh position={[0,1.16,0]}>
      <boxGeometry args={[6.5,0.08,4.65]}/>
      <meshStandardMaterial color="#83b9d8" transparent opacity={0.16}/>
    </mesh>
    {[-2.65,2.65].map(x=><mesh key={x} position={[x,0.58,0]}><boxGeometry args={[0.12,1.14,0.12]}/><meshStandardMaterial color="#a5c4d9" metalness={0.55}/></mesh>)}
    {deskPositions.slice(0,Math.min(agents.length,4)).map((pos,i)=><group key={i} position={pos}>
      <mesh position={[0,0.23,0]} castShadow><boxGeometry args={[0.68,0.09,0.43]}/><meshStandardMaterial color="#627d91" metalness={0.36}/></mesh>
      <mesh position={[0,0.43,-0.08]}><boxGeometry args={[0.34,0.25,0.035]}/><meshStandardMaterial color="#142b42" metalness={0.6}/></mesh>
      <mesh position={[0,0.43,-0.055]}><boxGeometry args={[0.29,0.19,0.012]}/><meshBasicMaterial color="#4d9bba"/></mesh>
      <AgentAvatar position={[0,0.0,0.38]} index={i+floor.number}/>
    </group>)}
    <mesh position={[2.46,0.27,-1.28]}><boxGeometry args={[0.88,0.44,0.56]}/><meshStandardMaterial color="#17344e" metalness={0.4}/></mesh>
    <Html position={[-2.78,1.02,-1.8]} center distanceFactor={8}>
      <button className={'hq3d-floor-label '+(isSelected?'selected':'')} onClick={(event)=>{event.stopPropagation();onSelect(floor.number)}}>
        <b>LANTAI 0{floor.number}</b><span>{floor.name}</span><small>{agents.length} profil karyawan AI</small>
      </button>
    </Html>
  </group>;
}

export default function VirtualHeadquarters3D({agents,sharedAgents,selectedFloor,onSelectFloor}:Props) {
  const selected = floors.find(f=>f.number===selectedFloor) || floors[0];
  const assigned = useMemo(()=>agents.filter(a=>selected.divisions.includes(a.division)),[agents,selected]);
  const sharedForFloor = selectedFloor===1 ? sharedAgents.slice(0,2) : selectedFloor===6 ? sharedAgents.slice(2) : [];
  return <div className="hq3d-layout">
    <section className="hq3d-scene-card">
      <div className="hq3d-scene-heading">
        <div><span className="eyebrow">IMMERSIVE CORPORATE BUILDING</span><h3>Gedung utama 4G NEXORA</h3><p>Enam lantai · 3D interaktif · Pilih lantai untuk membuka detail divisi</p></div>
        <span className="hq3d-mode">3D PREVIEW</span>
      </div>
      <div className="hq3d-canvas">
        <Canvas camera={{position:[11,8.8,12.5],fov:38}} shadows dpr={[1,1.5]}>
          <color attach="background" args={['#0b1727']}/>
          <ambientLight intensity={1.15}/>
          <directionalLight position={[7,12,8]} intensity={2.1} castShadow/>
          <pointLight position={[-5,4,2]} intensity={30} color="#4da7df"/>
          <pointLight position={[4,5,-4]} intensity={24} color="#54ddc5"/>
          <group position={[0,0,0]}>
            {floors.map(f=><OfficeFloor key={f.number} floor={f} agents={agents.filter(a=>f.divisions.includes(a.division))} selected={selectedFloor} onSelect={onSelectFloor}/>)}
            <mesh position={[0,4.02,0]}><boxGeometry args={[6.55,0.12,4.7]}/><meshStandardMaterial color="#8dbbd8" metalness={0.45}/></mesh>
            <mesh position={[0,4.48,0]}><boxGeometry args={[1.25,0.76,1.25]}/><meshStandardMaterial color="#64b9dd" emissive="#15516b" emissiveIntensity={0.4} metalness={0.6}/></mesh>
            <mesh position={[0,-4.15,0]}><boxGeometry args={[7.0,0.22,5.1]}/><meshStandardMaterial color="#152b42" roughness={0.55}/></mesh>
            <mesh position={[2.65,0,0]}><boxGeometry args={[0.5,8.3,0.5]}/><meshPhysicalMaterial color="#60afd0" transparent opacity={0.18} roughness={0.2}/></mesh>
            <mesh position={[-2.65,0,0]}><boxGeometry args={[0.5,8.3,0.5]}/><meshPhysicalMaterial color="#60afd0" transparent opacity={0.12} roughness={0.2}/></mesh>
          </group>
          <OrbitControls makeDefault enableDamping minDistance={8} maxDistance={24} maxPolarAngle={Math.PI/2.02}/>
        </Canvas>
        <div className="hq3d-hint">Geser untuk memutar · Scroll untuk zoom · Klik label lantai untuk memilih</div>
      </div>
      <div className="hq3d-floor-selector">{floors.map(f=><button key={f.number} className={selectedFloor===f.number?'active':''} onClick={()=>onSelectFloor(f.number)}><b>L{f.number}</b><span>{f.name}</span></button>)}</div>
    </section>
    <aside className="hq3d-detail-card">
      <span className="eyebrow">FLOOR DETAIL</span><div className="hq3d-floor-number">0{selectedFloor}</div>
      <h3>{selected.name}</h3><p>{selected.description}</p>
      <div className="hq3d-subheading">DIVISI DI LANTAI INI</div>
      {selected.divisions.map(d=><div className="hq3d-division" key={d}><span className="hq3d-status-dot"/>{d}</div>)}
      <div className="hq3d-subheading">SPECIALIST AGENTS · {assigned.length}</div>
      <div className="hq3d-agent-list">{assigned.map(a=><div className="hq3d-agent" key={a.id}><span className="hq3d-agent-avatar">AI</span><div><b>{a.name}</b><small>{a.role}</small></div><span className="hq3d-blueprint">BLUEPRINT</span></div>)}</div>
      {sharedForFloor.length>0&&<><div className="hq3d-subheading">SHARED AGENTS</div>{sharedForFloor.map(s=><div className="hq3d-division" key={s}><span className="hq3d-status-dot"/>{s}</div>)}</>}
      <div className="hq3d-note">Status BLUEPRINT bermakna profil dan tanggung jawab sudah dirancang, tetapi agen belum terhubung ke model AI atau menjalankan tugas otomatis.</div>
    </aside>
  </div>;
}
