import { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Gladiator } from './Gladiator';
import { useGame } from './store';
import { RACES, type RaceId } from './world/races';
import { DEFAULT_LOADOUT, resolveLoadout } from './rpg/items';
import { ARMOR_DYES, TRIM_GLOWS, VISOR_SWATCHES, resolveDyeHex, resolveTrimHex } from './rpg/cosmetics';
import { allocatedTotal, allocFromRecommended, buildInitialDraft, CLASS_PRESETS, formatFullFilename, HAIR_STYLES, HAIR_SWATCHES, PANT_SWATCHES, RACIAL_TRAITS, SKIN_SWATCHES, STARTER_HELMS, STARTER_STAT_POINTS, type CharacterDraft } from './rpg/characterCreation';
import { DEFAULT_STATS, STAT_INFO, STAT_KEYS, type StatKey } from './rpg/stats';

const steps = ['IDENTITY', 'FIGHTING SCHOOL', 'APPEARANCE'];

function Swatches({ label, colors, value, onChange }: { label: string; colors: { value: string; hex: string; name: string }[]; value: string; onChange: (value: string) => void }) {
  return <fieldset className="creator-swatches"><legend>{label}</legend><div>{colors.map((color) => (
    <button key={color.value} type="button" className={`creator-swatch ${value === color.value ? 'selected' : ''}`} style={{ backgroundColor: color.hex }} title={color.name} aria-label={`${label}: ${color.name}`} aria-pressed={value === color.value} onClick={() => onChange(color.value)} />
  ))}</div></fieldset>;
}

function Preview({ draft, yaw }: { draft: CharacterDraft; yaw: number }) {
  const preset = CLASS_PRESETS.find((item) => item.id === draft.presetId) ?? CLASS_PRESETS[0];
  const gear = resolveLoadout({ ...DEFAULT_LOADOUT, weaponId: preset.weaponId, offhandId: preset.offhandId, helmId: draft.helmId });
  return <Canvas camera={{ position: [0, 1.15, 5.5], fov: 35 }} onCreated={({ camera }) => camera.lookAt(0, 1.05, 0)} dpr={[1, 1.5]} gl={{ antialias: false }}>
    <ambientLight intensity={1.5} />
    <directionalLight position={[3, 5, 4]} intensity={2.2} />
    <pointLight position={[-3, 2, 1]} color="#50d9d4" intensity={18} />
    <group rotation={[0, yaw, 0]}>
      <Gladiator gear={gear.visuals} color={resolveDyeHex(draft.armorDye)} accent={resolveTrimHex(draft.trimGlow)} visorColor={draft.visorColor} appearance={draft} scale={gear.scale} />
    </group>
  </Canvas>;
}

export function CharacterCreator() {
  const [draft, setDraft] = useState(() => buildInitialDraft('custom'));
  const [step, setStep] = useState(0);
  const [yaw, setYaw] = useState(0);
  const createCharacter = useGame((state) => state.createCharacter);
  const update = (patch: Partial<CharacterDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const preset = CLASS_PRESETS.find((item) => item.id === draft.presetId) ?? CLASS_PRESETS[0];
  const remaining = STARTER_STAT_POINTS - allocatedTotal(draft.allocated);
  const adjust = (key: StatKey, amount: number) => {
    if ((amount > 0 && remaining <= 0) || (amount < 0 && draft.allocated[key] <= 0)) return;
    update({ allocated: { ...draft.allocated, [key]: draft.allocated[key] + amount } });
  };
  const colorChoices = (colors: readonly string[]) => colors.map((hex) => ({ value: hex, hex, name: hex }));
  return <main className="creator">
    <header className="creator-header"><div><span className="creator-kicker">BONEYARD / NEW GLADIATOR</span><h1>ENTER THE GRID</h1></div><div className="creator-step-label">{String(step + 1).padStart(2, '0')} / 03 <span>{steps[step]}</span></div></header>
    <div className="creator-layout">
      <section className="creator-preview" aria-label="Character preview">
        <div className="creator-preview-heading"><span>IDENTITY RECORD</span><strong>{formatFullFilename(draft.handleBase, draft.race, draft.corruptedShell)}</strong></div>
        <div className="creator-canvas"><Preview draft={draft} yaw={yaw} /></div>
        <div className="creator-preview-footer"><span>{preset.name} / {RACIAL_TRAITS[draft.race].ext}</span><div><button type="button" aria-label="Rotate character left" onClick={() => setYaw(yaw - Math.PI / 4)}>←</button><button type="button" aria-label="Rotate character right" onClick={() => setYaw(yaw + Math.PI / 4)}>→</button></div></div>
      </section>
      <section className="creator-content">
        <nav className="creator-steps" aria-label="Character creation steps">{steps.map((label, index) => <button key={label} type="button" onClick={() => setStep(index)} aria-current={step === index ? 'step' : undefined}><span>0{index + 1}</span> {label}</button>)}</nav>
        <div className="creator-body">
          {step === 0 && <><p className="creator-kicker">A STRANGER IN THE MACHINE</p><h2>Choose your file.</h2><p className="creator-copy">Inside an old computer, the files have built a city of their own. Pick the guise you will wear among them.</p>
            <label className="creator-label" htmlFor="character-name">GLADIATOR HANDLE</label><div className="creator-name"><input id="character-name" maxLength={24} value={draft.handleBase} onChange={(event) => update({ handleBase: event.target.value })} autoComplete="off" /><span>{draft.corruptedShell ? '.COR' : RACIAL_TRAITS[draft.race].ext}</span></div>
            <div className="creator-options">{(Object.keys(RACES) as RaceId[]).map((id) => <button type="button" key={id} className={draft.race === id ? 'selected' : ''} onClick={() => update({ race: id })}><strong>{RACES[id].name.replace('THE ', '')}</strong><span>{RACES[id].extensions}</span><small>{RACIAL_TRAITS[id].summary}</small></button>)}</div>
            <label className="creator-check"><input type="checkbox" checked={draft.corruptedShell} onChange={(event) => update({ corruptedShell: event.target.checked })} /> Use a .COR filename</label>
          </>}
          {step === 1 && <><p className="creator-kicker">YOUR FIRST LOADOUT</p><h2>Find your edge.</h2><p className="creator-copy">Choose a fighting school and distribute three starting points. Equipment can be changed later.</p>
            <div className="creator-options">{CLASS_PRESETS.map((item) => <button type="button" key={item.id} className={draft.presetId === item.id ? 'selected' : ''} onClick={() => update({ presetId: item.id, allocated: allocFromRecommended(item.id) })}><strong>{item.name}</strong><small>{item.desc}</small></button>)}</div>
            <div className="creator-stat-heading"><span>ATTRIBUTES</span><strong>{remaining} POINTS LEFT</strong></div><div className="creator-stats">{STAT_KEYS.map((key) => <div key={key} className="creator-stat"><span title={STAT_INFO[key].desc}>{STAT_INFO[key].label}<small>{STAT_INFO[key].short}{RACIAL_TRAITS[draft.race].statKey === key ? ' +1 FILE BONUS' : ''}</small></span><button type="button" aria-label={`Decrease ${STAT_INFO[key].label}`} disabled={draft.allocated[key] === 0} onClick={() => adjust(key, -1)}>−</button><strong>{DEFAULT_STATS[key] + draft.allocated[key] + (RACIAL_TRAITS[draft.race].statKey === key ? 1 : 0)}</strong><button type="button" aria-label={`Increase ${STAT_INFO[key].label}`} disabled={remaining === 0} onClick={() => adjust(key, 1)}>+</button></div>)}</div>
          </>}
          {step === 2 && <><p className="creator-kicker">THE PRISM ATELIER</p><h2>Make your mark.</h2><p className="creator-copy">Shape your silhouette and colors before stepping into Cache City.</p>
            <label className="creator-label" htmlFor="hair-style">HAIR STYLE</label><select id="hair-style" value={draft.hairKind} onChange={(event) => update({ hairKind: event.target.value as CharacterDraft['hairKind'] })}>{HAIR_STYLES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select>
            <label className="creator-label" htmlFor="helmet">HEADGEAR</label><select id="helmet" value={draft.helmId} onChange={(event) => update({ helmId: event.target.value })}>{STARTER_HELMS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select>
            <Swatches label="SKIN" colors={colorChoices(SKIN_SWATCHES)} value={draft.skinColor} onChange={(skinColor) => update({ skinColor })} />
            <Swatches label="HAIR" colors={colorChoices(HAIR_SWATCHES)} value={draft.hairColor} onChange={(hairColor) => update({ hairColor })} />
            <Swatches label="TROUSERS" colors={colorChoices(PANT_SWATCHES)} value={draft.pantsColor} onChange={(pantsColor) => update({ pantsColor })} />
            <Swatches label="ARMOR DYE" colors={ARMOR_DYES.map((item) => ({ value: item.id, hex: item.hex, name: item.name }))} value={draft.armorDye} onChange={(armorDye) => update({ armorDye })} />
            <Swatches label="TRIM" colors={TRIM_GLOWS.map((item) => ({ value: item.id, hex: item.hex, name: item.name }))} value={draft.trimGlow} onChange={(trimGlow) => update({ trimGlow })} />
            <Swatches label="VISOR" colors={VISOR_SWATCHES.map((item) => ({ value: item.hex, hex: item.hex, name: item.name }))} value={draft.visorColor} onChange={(visorColor) => update({ visorColor })} />
          </>}
        </div>
        <footer className="creator-footer"><button type="button" className="creator-back" disabled={step === 0} onClick={() => setStep(step - 1)}>BACK</button>{step < 2 ? <button type="button" className="creator-next" onClick={() => setStep(step + 1)}>CONTINUE <span>→</span></button> : <button type="button" className="creator-next" disabled={remaining !== 0} onClick={() => createCharacter(draft)}>ENTER CACHE CITY <span>→</span></button>}</footer>
      </section>
    </div>
  </main>;
}