import { useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { STATIONS } from './world/layout';
import { COLOSSEUMS } from './world/universe';
import { DERELICT_BOSSES, nearestDerelictBoss } from './world/derelictBosses';
import { quarterAt, RACES, RACE_LIST, type RaceId } from './world/races';
import { MEMORY_ECHOES } from './world/MemoryWoods';
import { discountedCost, ownerShopDiscount } from './world/properties';
import {
  generateSpectatorMatchup, streakMultiplierFor, useGame, WAGER_OATHS, type DeadlockResult,
} from './store';
import { useArena, type LimbHud } from './arena/arenaStore';
import { boonById } from './arena/boons';
import { type LimbKey } from './arena/combat';
import { LADDER, LOOKS } from './arena/run';
import {
  ARMOR_DYES, AURAS, RACE_PRESETS, resolveDyeHex, resolveTrimHex, TRAILS, TRIM_GLOWS, VISOR_SWATCHES,
} from './rpg/cosmetics';
import {
  ACCESSORY_STYLES, allocatedTotal, allocFromRecommended, BOOT_STYLES, BOOT_SWATCHES,
  BOTTOM_STYLES, buildInitialDraft, CHARACTER_TAGS, CLASS_PRESETS, FACE_PRESETS,
  formatFullFilename, HAIR_STYLES, HAIR_SWATCHES, ORIGIN_CHARACTERS, PANT_SWATCHES,
  RACIAL_TRAITS, RANDOM_HANDLES, STARTER_HELMS, STARTER_STAT_POINTS,
  SYNTH_INSTRUMENTS, TOP_STYLES, type CharacterDraft, type CharacterTagId, type OriginId, type PresetId,
} from './rpg/characterCreation';
import {
  DEMON_HORN_STYLES, SPECIES_BY_ID, SPECIES_LIST, type DemonHornStyle, type SpeciesId,
} from './rpg/species';
import {
  BODIES, CAPES, ECHO_CORES, gearTierOf, gearUpgradeCost, HELMS, MAX_GEAR_TIER, OFFHANDS,
  resolveLoadout, WEAPONS, type GearSlot,
} from './rpg/items';
import {
  CONSUMABLES, MAX_FLASKS, STAT_INFO, STAT_KEYS, fameRankOf, nextFameRankOf, xpForNextLevel,
} from './rpg/stats';
import { generateFightCards } from './rpg/quests';
import { REGIONAL_STORIES, activeStageOf } from './rpg/stories';
import { sfx } from './art/sfx';

function TopRightControls() {
  const el = useRef<HTMLDivElement>(null);
  const { ps1Mode, togglePs1Mode } = useGame();
  const [synthOn, setSynthOn] = useState(() => sfx.isMusicEnabled());
  useEffect(() => {
    let frames = 0, last = performance.now(), raf = 0;
    const loop = (now: number) => {
      frames++;
      if (now - last >= 500) {
        if (el.current) el.current.textContent = `${Math.round((frames * 1000) / (now - last))} FPS`;
        frames = 0; last = now;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div style={{ position: 'absolute', top: 14, right: 18, display: 'flex', gap: 8, alignItems: 'center' }}>
      <button
        className="clickable btn"
        style={{ padding: '4px 10px', fontSize: 11, letterSpacing: '.1em', color: synthOn ? '#3ff0ff' : '#8c81a8', borderColor: synthOn ? '#3ff0ff' : '#6e5a88' }}
        onClick={() => setSynthOn(sfx.toggleMusic())}
        title="Toggle adaptive PS1 synthwave soundtrack"
      >
        SYNTH: {synthOn ? 'ON' : 'OFF'}
      </button>
      <button
        className="clickable btn"
        style={{ padding: '4px 10px', fontSize: 11, letterSpacing: '.12em', color: ps1Mode ? '#4dffa0' : '#a78bfa', borderColor: ps1Mode ? '#4dffa0' : '#6e5a88' }}
        onClick={togglePs1Mode}
        title="Toggle PS1 retro resolution & CRT lines [P]"
      >
        PS1 CRT: {ps1Mode ? 'ON' : 'OFF'}
      </button>
      <div ref={el} style={{ fontSize: 11, fontWeight: 700, color: '#e8dcc0', opacity: 0.92, minWidth: 56, textAlign: 'right', background: 'rgba(10, 8, 20, 0.72)', padding: '4px 8px', borderRadius: 2, border: '1px solid #6e5a88' }} />
    </div>
  );
}

function TownStatusStrip() {
  const g = useGame();
  if (g.scene !== 'ludus') return null;
  const rank = fameRankOf(g.fame);
  const needXp = xpForNextLevel(g.level);
  const xpPct = Math.min(100, (g.xp / needXp) * 100);
  const gear = resolveLoadout(g.loadout, g.gearLevels);
  const q = quarterAt(g.worldPos.x, g.worldPos.z);
  const nearBoss = nearestDerelictBoss(g.worldPos.x, g.worldPos.z, g.defeatedWildBosses);
  const showStreetBars = g.weaponDrawn || g.streetVitals.hp < g.streetVitals.maxHp;

  return (
    <>
      {/* Single Razor-Thin Top Arcade Compass Strip */}
      {!g.atlasOpen && !g.panel && !g.arrestPrompt && !g.activeEchoId && (
        <div
          className="ps1-box"
          style={{
            position: 'absolute', top: 10, left: '50%', transform: 'translateX(-50%)',
            padding: '5px 14px', borderColor: q.color,
            display: 'flex', alignItems: 'center', gap: 12, fontSize: 10, letterSpacing: '.11em',
            whiteSpace: 'nowrap', pointerEvents: 'none',
          }}
        >
          <span style={{ color: q.color, fontWeight: 700 }}>{q.shortName}</span>
          <span style={{ color: '#4d3f66' }}>|</span>
          <span style={{ color: g.nearestBeacon.color }}>
            ◆ COLOSSEUM {g.nearestBeacon.dist}m {g.nearestBeacon.bearing}
          </span>
          {!q.inCity && nearBoss && !nearBoss.defeated ? (
            <>
              <span style={{ color: '#4d3f66' }}>|</span>
              <span style={{ color: nearBoss.boss.color }}>
                ★ {nearBoss.boss.name} {nearBoss.dist}m {nearBoss.bearing}
              </span>
            </>
          ) : g.nearestEchoHud ? (
            <>
              <span style={{ color: '#4d3f66' }}>|</span>
              <span style={{ color: '#4dffa0' }}>
                ◇ ECHO {g.nearestEchoHud.dist}m {g.nearestEchoHud.bearing}
              </span>
            </>
          ) : null}
        </div>
      )}

      {/* Slim Corner Gladiator Badge */}
      <div
        className="ps1-box clickable"
        style={{
          position: 'absolute', top: 44, left: 18, padding: '8px 12px',
          display: 'grid', gap: 5, width: 244,
        }}
      >
        <div style={{ color: '#3ff0ff', fontSize: 10, fontWeight: 700, letterSpacing: '.08em', overflowWrap: 'anywhere' }}>
          {g.playerHandle}
        </div>
        {g.playerTags.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {g.playerTags.map((tid) => {
              const td = CHARACTER_TAGS.find((t) => t.id === tid);
              return (
                <span key={tid} style={{ fontSize: 8, padding: '1px 5px', border: `1px solid ${td?.color ?? '#ffc95c'}`, color: td?.color ?? '#ffc95c', background: '#07050e' }}>
                  {td?.label ?? tid.toUpperCase()}
                </span>
              );
            })}
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10, letterSpacing: '.12em' }}>
          <span style={{ color: g.timeOfDay === 'morning' ? '#3ff0ff' : '#ff4fd8' }}>
            CYCLE {g.day}
          </span>
          <span style={{ color: rank.color }}>{rank.name}</span>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 11, color: '#e9e6ff', letterSpacing: '.1em' }}>LVL {g.level}</span>
          <div className="ps1-bar-track" style={{ flex: 1, height: 8 }}>
            <div className="ps1-bar-fill" style={{ width: `${xpPct}%`, backgroundColor: '#3ff0ff' }} />
          </div>
          {g.statPoints > 0 && (
            <button
              className="clickable btn"
              style={{ padding: '1px 6px', fontSize: 9, borderColor: '#4dffa0', color: '#4dffa0' }}
              onClick={() => g.openPanel('locker')}
            >
              +{g.statPoints}
            </button>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10, letterSpacing: '.08em' }}>
          <span style={{ color: '#ffc95c', fontWeight: 700 }}>{g.denarii}C</span>
          <span style={{ color: '#ff8a3d', fontWeight: 700 }}>{g.forgeShards} SHARDS</span>
          <span style={{ color: g.flasks > 0 ? '#4dffa0' : '#8c81a8' }}>
            HP+ {g.flasks}/{MAX_FLASKS}
          </span>
        </div>

        {showStreetBars && (
          <div style={{ display: 'grid', gap: 3, paddingTop: 2 }}>
            <Bar v={g.streetVitals.hp} max={g.streetVitals.maxHp} color="#ff4f6d" w={218} />
            <Bar v={g.streetVitals.st} max={g.streetVitals.maxSt} color="#4dffa0" w={175} />
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 9, color: '#a99dc4' }}>
          <span style={{ color: gear.color, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 158 }}>
            {gear.name}
          </span>
          <span style={{ color: g.bestStreak > 0 ? '#ffd866' : '#8c81a8' }}>
            {g.onCycle ? 'CYCLE' : g.weaponDrawn ? 'ARMED' : g.bestStreak > 0 ? `BEST ${g.bestStreak}×` : 'ON FOOT'}
          </span>
        </div>

        {g.bounty > 0 && (
          <div
            style={{
              fontSize: 9, padding: '2px 6px', background: '#260814',
              border: '1px solid #ff3b5c', color: '#ff4f6d', letterSpacing: '.1em', textAlign: 'center',
            }}
          >
            SYSWATCH BOUNTY: {g.bounty}C
          </div>
        )}
      </div>
    </>
  );
}

function StreetOverlays() {
  const g = useGame();
  const [showToast, setShowToast] = useState(false);
  const [showCallout, setShowCallout] = useState(false);

  useEffect(() => {
    if (!g.streetToast) { setShowToast(false); return; }
    setShowToast(true);
    const id = setTimeout(() => setShowToast(false), 5200);
    return () => clearTimeout(id);
  }, [g.streetToast?.id]);

  useEffect(() => {
    if (!g.streetCallout) { setShowCallout(false); return; }
    setShowCallout(true);
    const id = setTimeout(() => setShowCallout(false), 1100);
    return () => clearTimeout(id);
  }, [g.streetCallout?.id]);

  if (g.scene !== 'ludus') return null;

  return (
    <>
      {(g.streetLockName || g.weaponDrawn) && !g.onCycle && !g.panel && !g.atlasOpen && !g.activePropertyId && !g.activeEchoId && (
        <div
          className="ps1-box"
          style={{
            position: 'absolute', top: 52, left: '50%', transform: 'translateX(-50%)',
            padding: '4px 12px', fontSize: 11, letterSpacing: '.14em',
            borderColor: g.streetArmed ? '#3ff0ff' : '#ff4fd8',
            color: '#e9e6ff', whiteSpace: 'nowrap', display: 'flex', gap: 10,
          }}
        >
          <span style={{ color: '#ffc95c', fontWeight: 700 }}>
            STANCE: {g.streetStance === 'high' ? 'HIGH ▲' : g.streetStance === 'low' ? 'LOW ▼' : 'MID ●'}
          </span>
          <span style={{ color: g.streetArmed ? '#4dffa0' : '#ff4fd8' }}>
            {g.streetArmed ? 'ARMED [F THROW]' : 'BARE-HANDED [F GRAB]'}
          </span>
          {g.streetLockName && <span style={{ color: '#3ff0ff' }}>· {g.streetLockName}</span>}
        </div>
      )}

      {showCallout && g.streetCallout && (
        <div
          style={{
            position: 'absolute', top: 132, left: '50%', transform: 'translateX(-50%)',
            fontSize: 22, fontWeight: 700, letterSpacing: '.24em',
            color: g.streetCallout.color,
            textShadow: `2px 2px 0 #05030a, 0 0 18px ${g.streetCallout.color}`,
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          {g.streetCallout.text}
        </div>
      )}

      {showToast && g.streetToast && !g.panel && !g.atlasOpen && (
        <div
          className="ps1-box"
          style={{
            position: 'absolute', bottom: g.nearNpc || g.near || g.nearColosseumId || g.nearBossId || g.nearEchoId ? 124 : 58,
            left: '50%', transform: 'translateX(-50%)',
            padding: '6px 14px', maxWidth: 430, textAlign: 'center',
            borderColor: g.streetToast.color, display: 'grid', gap: 2,
            pointerEvents: 'none',
          }}
        >
          <div style={{ fontSize: 9, letterSpacing: '.14em', color: g.streetToast.color, fontWeight: 700 }}>
            {g.streetToast.speaker}
          </div>
          <div style={{ fontSize: 11, color: '#e9e6ff', lineHeight: 1.35 }}>"{g.streetToast.text}"</div>
        </div>
      )}

      {g.streetExecuteReady && !g.onCycle && !g.panel && !g.arrestPrompt && !g.inJail && !g.atlasOpen && !g.activePropertyId && !g.activeEchoId && (
        <div
          className="ps1-box limb-crit"
          style={{
            position: 'absolute', bottom: 108, left: '50%', transform: 'translateX(-50%)',
            padding: '7px 18px', borderColor: '#ffc95c',
            background: '#22060ee6', color: '#ffc95c',
            fontSize: 14, fontWeight: 700, letterSpacing: '.2em',
            textShadow: '0 0 10px #ff3b5c',
          }}
        >
          [E] EXECUTE FINISHER!
        </div>
      )}

      {g.onCycle && !g.panel && !g.arrestPrompt && !g.inJail && !g.atlasOpen && !g.activePropertyId && !g.activeEchoId && (
        <div
          className="ps1-box"
          style={{
            position: 'absolute', bottom: 54, left: '50%', transform: 'translateX(-50%)',
            padding: '6px 16px', borderColor: '#3ff0ff88',
            color: '#3ff0ff', fontSize: 11, letterSpacing: '.14em', whiteSpace: 'nowrap',
          }}
        >
          [SPACE] HOLD TO POWER-DRIFT · RELEASE FOR TURBO BOOST · [LMB] FLYING DISMOUNT CLEAVE
        </div>
      )}

      {g.nearNpc && !g.panel && !g.arrestPrompt && !g.inJail && !g.atlasOpen && !g.activePropertyId && !g.onCycle && (
        <div
          className="ps1-box"
          style={{
            position: 'absolute', bottom: g.near || g.nearPropertyId || g.nearColosseumId ? 104 : 56, left: '50%', transform: 'translateX(-50%)',
            padding: '8px 16px', minWidth: 320, textAlign: 'center', display: 'grid', gap: 5,
            borderColor: g.nearNpc.hostile ? '#ff4f6d' : '#3ff0ff',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, fontSize: 11 }}>
            <span style={{ color: g.nearNpc.hostile ? '#ff4f6d' : '#3ff0ff', fontWeight: 700 }}>{g.nearNpc.filename}</span>
            <span style={{ color: '#ffc95c', fontSize: 10, letterSpacing: '.12em' }}>
              {g.nearNpc.role.toUpperCase()} · {g.nearNpc.mood.toUpperCase()}
            </span>
          </div>
          {g.nearNpc.hostile && <Bar v={g.nearNpc.hp} max={g.nearNpc.maxHp} color="#ff4f6d" w={290} />}
          <div style={{ fontSize: 10, color: '#cfc6e8', letterSpacing: '.1em' }}>
            [T] GREET · [G] PROVOKE · {g.weaponDrawn ? '[LMB/J/K] STRIKE' : '[X] DRAW BLADE'}
          </div>
        </div>
      )}

      {g.inJail && (
        <div
          className="ps1-box clickable"
          style={{
            position: 'absolute', bottom: 64, left: '50%', transform: 'translateX(-50%)',
            padding: '14px 20px', width: 'min(480px, 90vw)', display: 'grid', gap: 10,
            borderColor: '#ff4f6d', textAlign: 'center',
          }}
        >
          <div style={{ fontSize: 15, color: '#ff4f6d', fontWeight: 700, letterSpacing: '.2em' }}>
            QUARANTINE CELL // CONTAINMENT LOCKED
          </div>
          <p style={{ fontSize: 11, color: '#cfc6e8' }}>
            Held by SysWatch under the Data-Aqueduct. Bounty: {g.bounty} Cycles. Serve one cycle to wipe your ledger cleanly, or bypass the laser grid right now.
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              className="clickable btn"
              style={{ borderColor: '#4dffa0', color: '#4dffa0', fontSize: 11, padding: '8px 14px' }}
              onClick={() => g.serveJailSentence()}
            >
              SERVE 1 CYCLE (CLEAR BOUNTY)
            </button>
            <button
              className="clickable btn"
              style={{ borderColor: '#ff4f6d', color: '#ff4f6d', fontSize: 11, padding: '8px 14px' }}
              onClick={() => g.breakOutOfJail()}
            >
              HACK LOCK & BREAK OUT! (+25 BOUNTY)
            </button>
          </div>
        </div>
      )}

      {g.arrestPrompt && (
        <div className="panel clickable">
          <div className="ps1-box" style={{ display: 'grid', gap: 14, width: 'min(480px, 92vw)', borderColor: '#ff3b5c', justifyItems: 'center' }}>
            <h1 style={{ color: '#ff3b5c', fontSize: 24, letterSpacing: '.24em' }}>SYSWATCH INTERCEPT</h1>
            <p style={{ color: '#e9e6ff' }}>
              Officer <span style={{ color: '#ff4f6d' }}>{g.arrestPrompt.officerName}</span> halts your runtime!
            </p>
            <div style={{ fontSize: 13, color: '#ffc95c', letterSpacing: '.14em' }}>
              CURRENT BOUNTY: {g.arrestPrompt.bounty} CYCLES (YOU: {g.denarii})
            </div>
            <div style={{ display: 'grid', gap: 8, width: '100%' }}>
              <button
                className="clickable btn"
                disabled={g.denarii < g.arrestPrompt.bounty}
                style={{
                  width: '100%', opacity: g.denarii < g.arrestPrompt.bounty ? 0.45 : 1,
                  borderColor: '#ffc95c', color: '#ffc95c',
                }}
                onClick={() => g.payBounty()}
              >
                PAY FINE ({g.arrestPrompt.bounty} CYCLES)
              </button>
              <button
                className="clickable btn"
                style={{ width: '100%', borderColor: '#a78bfa', color: '#a78bfa' }}
                onClick={() => g.enterJail()}
              >
                SUBMIT TO QUARANTINE CELL
              </button>
              <button
                className="clickable btn"
                style={{ width: '100%', borderColor: '#ff4f6d', color: '#ff4f6d' }}
                onClick={() => g.closeArrestPrompt()}
              >
                RESIST ARREST! (FIGHT SYSWATCH)
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function ownedForSlot(g: ReturnType<typeof useGame.getState>, slot: GearSlot): string[] {
  if (slot === 'weapon') return g.ownedWeapons;
  if (slot === 'offhand') return g.ownedOffhands;
  if (slot === 'helm') return g.ownedHelms;
  if (slot === 'body') return g.ownedBodies;
  return g.ownedCapes;
}

function equippedForSlot(g: ReturnType<typeof useGame.getState>, slot: GearSlot): string {
  if (slot === 'weapon') return g.loadout.weaponId;
  if (slot === 'offhand') return g.loadout.offhandId;
  if (slot === 'helm') return g.loadout.helmId;
  if (slot === 'body') return g.loadout.bodyId;
  return g.loadout.capeId;
}

function LockerDrawer({ initialTab }: { initialTab?: 'gear' | 'atelier' | 'stats' | 'races' }) {
  const g = useGame();
  const [tab, setTab] = useState<'gear' | 'atelier' | 'stats' | 'races'>(
    initialTab ?? (g.statPoints > 0 ? 'stats' : 'gear'),
  );
  const gear = useMemo(() => resolveLoadout(g.loadout, g.gearLevels), [g.loadout, g.gearLevels]);
  const weaponDef = WEAPONS.find((w) => w.id === g.loadout.weaponId) ?? WEAPONS[0];
  const activeDyeHex = resolveDyeHex(g.cosmetics.armorDye);
  const activeTrimHex = resolveTrimHex(g.cosmetics.trimGlow);

  const slotGroups: { slot: GearSlot; label: string; items: { id: string; name: string; desc: string; cost: number }[] }[] = [
    { slot: 'weapon', label: 'MAIN WEAPON (SETS MOVESET)', items: WEAPONS },
    { slot: 'offhand', label: weaponDef.twoHanded ? 'OFF-HAND (STORED WHILE WIELDING 2H)' : 'OFF-HAND / SHIELD / NET', items: OFFHANDS },
    { slot: 'helm', label: 'HEADER / VISOR', items: HELMS },
    { slot: 'body', label: 'SHELL ARMOR', items: BODIES },
    { slot: 'cape', label: 'DATA STREAMER / CAPE', items: CAPES },
  ];

  return (
    <div className="ps1-box ps1-armory-drawer clickable">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #c99b4355', paddingBottom: 8 }}>
        <div>
          <h2 className="ps1-heading" style={{ color: '#ffc95c', fontSize: 18, letterSpacing: '.2em' }}>LOCKER &amp; PRISM ATELIER</h2>
          <div style={{ fontSize: 10, color: '#ff8a3d', marginTop: 2 }}>
            <span style={{ color: '#ffc95c' }}>{g.denarii}C</span> · {g.forgeShards} SHARDS
          </div>
        </div>
        <div style={{ display: 'flex', gap: 5 }}>
          <button className="clickable btn" style={{ padding: '4px 8px', fontSize: 10 }} onClick={() => g.rotateAtelier(-0.65)}>◀ SPIN</button>
          <button className="clickable btn" style={{ padding: '4px 8px', fontSize: 10 }} onClick={() => g.rotateAtelier(0.65)}>SPIN ▶</button>
          <button className="clickable btn" style={{ padding: '4px 8px', fontSize: 10, borderColor: '#3ff0ff', color: '#3ff0ff' }} onClick={() => g.reopenCharacterCreator()}>RE-FORGE</button>
          <button className="clickable btn" style={{ padding: '4px 9px', fontSize: 10 }} onClick={() => g.openPanel(null)}>CLOSE</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
        {([
          { id: 'gear', label: 'GEAR', col: '#ffc95c' },
          { id: 'atelier', label: 'ATELIER', col: '#ff4fd8' },
          { id: 'stats', label: g.statPoints > 0 ? `SPECS +${g.statPoints}` : 'SPECS', col: '#4dffa0' },
          { id: 'races', label: '4 RACES', col: '#3ff0ff' },
        ] as const).map((t) => (
          <button
            key={t.id}
            className="clickable btn"
            style={{
              padding: '6px 4px', fontSize: 10, letterSpacing: '.08em', width: '100%',
              borderColor: tab === t.id ? t.col : '#4d3f66',
              color: tab === t.id ? t.col : '#cfc6e8',
              background: tab === t.id ? '#1e1633' : '#0b0816',
            }}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'gear' && (
        <div style={{ display: 'grid', gap: 9 }}>
          <div style={{ padding: '8px 10px', background: '#07050e', border: `1px solid ${activeDyeHex}`, display: 'grid', gap: 3, fontSize: 10 }}>
            <div style={{ color: activeDyeHex, fontSize: 12, fontWeight: 700 }}>{gear.name}</div>
            <div style={{ color: activeTrimHex }}>Light: {gear.moves.light.name} · Heavy: {gear.moves.heavy.name}</div>
            <div style={{ color: '#cfc6e8' }}>
              Shell HP: H{gear.armor.helm} / B{gear.armor.pauldron} / S{gear.armor.shield} · DMG ×{gear.dmgMul.toFixed(2)} · Speed {Math.round(gear.speedMul * 100)}%
            </div>
          </div>

          {slotGroups.map(({ slot, label, items }) => {
            const ownedIds = ownedForSlot(g, slot);
            const curId = equippedForSlot(g, slot);
            const ownedItems = items.filter((x) => ownedIds.includes(x.id));
            return (
              <div key={slot} style={{ display: 'grid', gap: 4 }}>
                <div style={{ fontSize: 10, color: '#ffc95c', letterSpacing: '.12em' }}>{label}</div>
                <div style={{ display: 'grid', gap: 4 }}>
                  {ownedItems.map((it) => {
                    const eq = curId === it.id;
                    const tier = gearTierOf(g.gearLevels, it.id);
                    const upg = gearUpgradeCost(it.cost, tier);
                    const canUpg = it.id !== 'none' && tier < MAX_GEAR_TIER;
                    const canPayUpg = g.denarii >= upg.cycles && g.forgeShards >= upg.shards;
                    return (
                      <div key={it.id} style={{ display: 'flex', gap: 4, alignItems: 'stretch' }}>
                        <button
                          className="clickable btn"
                          style={{
                            flex: 1, textAlign: 'left', padding: '6px 9px',
                            display: 'grid', gap: 2, letterSpacing: '.05em',
                            borderColor: eq ? '#4dffa0' : '#4d3f66',
                            color: eq ? '#4dffa0' : '#e9e6ff',
                            background: eq ? '#162420' : '#0b0816',
                          }}
                          onClick={() => g.equipItem(slot, it.id)}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10 }}>
                            <span>{eq ? '▶ ' : ''}{it.name}{it.id !== 'none' ? ` Mk.${tier}` : ''}</span>
                            {eq && <span style={{ fontSize: 9 }}>ON</span>}
                          </div>
                          <div style={{ fontSize: 9, opacity: 0.78 }}>{it.desc}</div>
                        </button>
                        {canUpg && (
                          <button
                            className="clickable btn"
                            disabled={!canPayUpg}
                            style={{
                              padding: '4px 7px', fontSize: 9, flexShrink: 0,
                              borderColor: canPayUpg ? '#ff8a3d' : '#4d3f66',
                              color: canPayUpg ? '#ff8a3d' : '#6e6587',
                              opacity: canPayUpg ? 1 : 0.45,
                            }}
                            onClick={() => g.upgradeGearItem(it.id)}
                          >
                            +{tier + 1}<br />{upg.cycles}C·{upg.shards}S
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div style={{ display: 'grid', gap: 5 }}>
            <div style={{ fontSize: 10, color: '#3ff0ff', letterSpacing: '.14em' }}>
              ECHO CORE SOCKET ({g.claimedEchoes.length} ECHOES)
            </div>
            <div style={{ display: 'grid', gap: 4 }}>
              {ECHO_CORES.filter((c) => g.ownedCores.includes(c.id)).map((c) => {
                const eq = (g.loadout.coreId ?? 'none') === c.id;
                return (
                  <button
                    key={c.id}
                    className="clickable btn"
                    style={{
                      width: '100%', textAlign: 'left', padding: '5px 8px', display: 'grid', gap: 2,
                      borderColor: eq ? c.color : '#4d3f66',
                      color: eq ? c.color : '#e9e6ff',
                      background: eq ? '#141a29' : '#0b0816',
                    }}
                    onClick={() => g.buyOrEquipCore(c.id)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10 }}>
                      <span>{eq ? '▶ ' : ''}{c.name}</span>
                      <span>{eq ? 'SOCKETED' : 'EQUIP'}</span>
                    </div>
                    <div style={{ fontSize: 9, opacity: 0.78 }}>{c.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'atelier' && (
        <div style={{ display: 'grid', gap: 10 }}>
          <div style={{ fontSize: 10, color: '#ff4fd8', letterSpacing: '.12em' }}>
            QUICK RACE STYLE PRESETS (LIVE 3D PREVIEW)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
            {RACE_PRESETS.map((p) => (
              <button
                key={p.raceId}
                className="clickable btn"
                style={{
                  width: '100%', padding: '6px 8px', textAlign: 'left', fontSize: 9,
                  borderColor: p.visorColor, color: p.visorColor,
                }}
                onClick={() => g.applyRacePreset(p.raceId)}
              >
                <div style={{ fontWeight: 700, fontSize: 10 }}>{p.label}</div>
                <div style={{ color: '#cfc6e8', fontSize: 8 }}>{p.tagline}</div>
              </button>
            ))}
          </div>

          <div style={{ fontSize: 10, color: '#ffc95c', letterSpacing: '.12em' }}>PRIMARY ARMOR DYE ({ARMOR_DYES.length})</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {ARMOR_DYES.map((d) => {
              const owned = g.ownedDyes.includes(d.id);
              const eq = g.cosmetics.armorDye === d.id;
              const disabled = !owned && g.denarii < d.cost;
              return (
                <button
                  key={d.id}
                  className="clickable btn"
                  disabled={disabled}
                  style={{
                    padding: '4px 8px', fontSize: 9, borderColor: eq ? '#ffffff' : d.hex,
                    color: d.hex, background: eq ? '#1d1833' : '#0b0816', opacity: disabled ? 0.42 : 1,
                  }}
                  onClick={() => g.buyOrEquipDye(d.id)}
                >
                  {eq ? '▶ ' : ''}{d.name}{!owned ? ` · ${d.cost}C` : ''}
                </button>
              );
            })}
          </div>

          <div style={{ fontSize: 10, color: '#3ff0ff', letterSpacing: '.12em' }}>NEON TRIM &amp; CAPE GLOW</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {TRIM_GLOWS.map((t) => {
              const owned = g.ownedTrims.includes(t.id);
              const eq = g.cosmetics.trimGlow === t.id;
              const disabled = !owned && g.denarii < t.cost;
              return (
                <button
                  key={t.id}
                  className="clickable btn"
                  disabled={disabled}
                  style={{
                    padding: '4px 8px', fontSize: 9, borderColor: eq ? '#ffffff' : t.hex,
                    color: t.hex, background: eq ? '#1d1833' : '#0b0816', opacity: disabled ? 0.42 : 1,
                  }}
                  onClick={() => g.buyOrEquipTrim(t.id)}
                >
                  {eq ? '▶ ' : ''}{t.name}{!owned ? ` · ${t.cost}C` : ''}
                </button>
              );
            })}
          </div>

          <div style={{ fontSize: 10, color: '#e9e6ff', letterSpacing: '.12em' }}>OPTIC VISOR GLOW</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {VISOR_SWATCHES.map((v) => {
              const eq = g.cosmetics.visorColor === v.hex;
              return (
                <button
                  key={v.hex}
                  className="clickable btn"
                  style={{
                    padding: '4px 8px', fontSize: 9,
                    borderColor: eq ? '#ffffff' : v.hex, color: v.hex,
                    background: eq ? '#1d1833' : '#0b0816',
                  }}
                  onClick={() => g.setVisorColor(v.hex)}
                >
                  {eq ? '▶ ' : ''}{v.name}
                </button>
              );
            })}
          </div>

          <div style={{ fontSize: 10, color: '#ffd866', letterSpacing: '.12em' }}>3D CHAMPION AURAS</div>
          <div style={{ display: 'grid', gap: 4 }}>
            {AURAS.map((a) => {
              const owned = g.ownedAuras.includes(a.id);
              const eq = g.cosmetics.auraId === a.id;
              const disabled = !owned && g.denarii < a.cost;
              return (
                <button
                  key={a.id}
                  className="clickable btn"
                  disabled={disabled}
                  style={{
                    width: '100%', textAlign: 'left', padding: '5px 8px', display: 'grid', gap: 1,
                    borderColor: eq ? '#4dffa0' : a.color, color: eq ? '#4dffa0' : a.color,
                    opacity: disabled ? 0.45 : 1,
                  }}
                  onClick={() => g.buyOrEquipAura(a.id)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10 }}>
                    <span>{eq ? '▶ ' : ''}{a.name}</span>
                    <span>{eq ? 'EQUIPPED' : owned ? 'OWNED' : `${a.cost}C`}</span>
                  </div>
                  <div style={{ fontSize: 8, color: '#cfc6e8' }}>{a.unlockHint ?? a.desc}</div>
                </button>
              );
            })}
          </div>

          <div style={{ fontSize: 10, color: '#ff8a3d', letterSpacing: '.12em' }}>WEAPON SLASH TRAILS</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {TRAILS.map((tr) => {
              const owned = g.ownedTrails.includes(tr.id);
              const eq = g.cosmetics.trailId === tr.id;
              const disabled = !owned && g.denarii < tr.cost;
              return (
                <button
                  key={tr.id}
                  className="clickable btn"
                  disabled={disabled}
                  style={{
                    padding: '4px 8px', fontSize: 9, borderColor: eq ? '#ffffff' : tr.color,
                    color: tr.color, opacity: disabled ? 0.45 : 1,
                  }}
                  onClick={() => g.buyOrEquipTrail(tr.id)}
                >
                  {eq ? '▶ ' : ''}{tr.name}{!owned ? ` · ${tr.cost}C` : ''}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'stats' && (
        <div style={{ display: 'grid', gap: 9 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#4dffa0' }}>
            <span>UNSPENT SPECS: {g.statPoints}</span>
            <span style={{ color: '#a99dc4' }}>LVL {g.level} ({g.xp}/{xpForNextLevel(g.level)} XP)</span>
          </div>
          {STAT_KEYS.map((k) => {
            const info = STAT_INFO[k];
            const val = g.stats[k];
            return (
              <div
                key={k}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
                  padding: '8px 10px', background: '#07050e', border: '1px solid #4d3f66',
                }}
              >
                <div style={{ display: 'grid', gap: 2 }}>
                  <div style={{ fontSize: 12, color: info.color, letterSpacing: '.1em' }}>
                    {info.label}: {val}
                  </div>
                  <div style={{ fontSize: 9, color: '#cfc6e8' }}>{info.desc}</div>
                </div>
                <button
                  className="clickable btn"
                  disabled={g.statPoints <= 0}
                  style={{
                    padding: '5px 12px', fontSize: 13, letterSpacing: '.05em',
                    opacity: g.statPoints > 0 ? 1 : 0.3,
                    borderColor: info.color, color: info.color,
                  }}
                  onClick={() => g.upgradeStat(k)}
                >
                  +
                </button>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'races' && (
        <div style={{ display: 'grid', gap: 8 }}>
          <div style={{ fontSize: 10, color: '#a99dc4', lineHeight: 1.4 }}>
            Cache City thrives inside a forgotten 1999 desktop tower. Four living File-Type nations share the grid—and none suspect you are actually a human operator.
          </div>
          {RACE_LIST.map((r) => (
            <div
              key={r.id}
              style={{
                padding: '8px 10px', background: '#07050e',
                border: `1px solid ${r.primary}`, display: 'grid', gap: 3, textAlign: 'left',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
                <span style={{ color: r.primary, fontWeight: 700 }}>{r.name}</span>
                <span style={{ color: r.secondary, fontSize: 9 }}>{r.extensions}</span>
              </div>
              <div style={{ fontSize: 9, color: '#ffc95c' }}>{r.quarterName} ({r.quarterDir}) · {r.archetype}</div>
              <div style={{ fontSize: 9, color: '#e9e6ff', lineHeight: 1.4 }}>{r.lore}</div>
            </div>
          ))}
        </div>
      )}

      <div style={{ fontSize: 10, opacity: 0.55, textAlign: 'center', paddingTop: 4 }}>[C] or [ESC] to close</div>
    </div>
  );
}

function ShopDrawer({ kind }: { kind: 'smith' | 'armorer' }) {
  const g = useGame();
  const disc = ownerShopDiscount(g.ownedProperties);
  const title = kind === 'smith' ? 'THE STACK FORGE' : 'VAULT ARMORY & CLINIC';
  const sections: { slot: GearSlot; label: string; items: { id: string; name: string; desc: string; cost: number; reqFame: number; color?: string; twoHanded?: boolean; netHeavy?: boolean }[] }[] =
    kind === 'smith'
      ? [
          { slot: 'weapon', label: 'HARD-LIGHT WEAPONS (FORGE Mk.I → Mk.V)', items: WEAPONS },
          { slot: 'offhand', label: 'HOLO-SHIELDS & TRAP NETS', items: OFFHANDS.filter((o) => o.id !== 'none') },
        ]
      : [
          { slot: 'helm', label: 'HEADERS / VISORS', items: HELMS.filter((h) => h.id !== 'none') },
          { slot: 'body', label: 'SHELL ARMOR', items: BODIES },
          { slot: 'cape', label: 'STREAMERS & MANTLES', items: CAPES.filter((c) => c.id !== 'none') },
        ];

  return (
    <div className="ps1-box ps1-armory-drawer clickable">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #c99b4355', paddingBottom: 8 }}>
        <div>
          <h2 className="ps1-heading" style={{ color: kind === 'smith' ? '#ff8a3d' : '#ffc95c', fontSize: 18, letterSpacing: '.18em' }}>{title}</h2>
          <div style={{ fontSize: 10, color: '#ffc95c', marginTop: 2 }}>
            {g.denarii}C · <span style={{ color: '#ff8a3d' }}>{g.forgeShards} SHARDS</span> · {g.fame} SIG
            {disc > 0 && <span style={{ color: '#4dffa0', marginLeft: 8 }}>(-{Math.round(disc * 100)}%)</span>}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 5 }}>
          <button className="clickable btn" style={{ padding: '4px 8px', fontSize: 10 }} onClick={() => g.rotateAtelier(-0.65)}>◀ SPIN</button>
          <button className="clickable btn" style={{ padding: '4px 8px', fontSize: 10 }} onClick={() => g.openPanel(null)}>CLOSE</button>
        </div>
      </div>

      {sections.map(({ slot, label, items }) => {
        const ownedIds = ownedForSlot(g, slot);
        const curId = equippedForSlot(g, slot);
        return (
          <div key={slot} style={{ display: 'grid', gap: 5 }}>
            <div style={{ fontSize: 10, color: '#ffc95c', letterSpacing: '.14em', marginTop: 4 }}>{label}</div>
            {items.map((it) => {
              const owned = ownedIds.includes(it.id);
              const eq = curId === it.id;
              const tier = gearTierOf(g.gearLevels, it.id);
              const upg = gearUpgradeCost(it.cost, tier);
              const canUpg = owned && tier < MAX_GEAR_TIER;
              const canPayUpg = g.denarii >= upg.cycles && g.forgeShards >= upg.shards;
              const price = discountedCost(it.cost, g.ownedProperties);
              const lockedSignal = !owned && g.fame < it.reqFame;
              const cantAfford = !owned && !lockedSignal && g.denarii < price;
              const col = it.color ?? '#ffc95c';
              return (
                <div key={it.id} style={{ display: 'flex', gap: 5, alignItems: 'stretch' }}>
                  <button
                    className="clickable btn"
                    disabled={lockedSignal || cantAfford}
                    style={{
                      flex: 1, textAlign: 'left', padding: '7px 10px', display: 'grid', gap: 3, letterSpacing: '.05em',
                      borderColor: eq ? '#4dffa0' : owned ? '#3ff0ff' : col,
                      color: eq ? '#4dffa0' : lockedSignal || cantAfford ? '#8c81a8' : '#e9e6ff',
                      opacity: lockedSignal ? 0.52 : cantAfford ? 0.72 : 1,
                      background: eq ? '#162420' : '#0b0816',
                    }}
                    onClick={() => g.buyAndEquipItem(slot, it.id)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                      <span style={{ color: eq ? '#4dffa0' : col }}>
                        {eq ? '▶ ' : ''}{it.name}{owned ? ` Mk.${tier}` : ''}{it.twoHanded ? ' [2H]' : it.netHeavy ? ' [NET]' : ''}
                      </span>
                      <span style={{ fontSize: 10 }}>
                        {eq ? 'EQUIPPED' : owned ? 'EQUIP' : lockedSignal ? `REQ ${it.reqFame} SIG` : `${price}C`}
                      </span>
                    </div>
                    <div style={{ fontSize: 9, color: '#cfc6e8' }}>{it.desc}</div>
                  </button>
                  {canUpg && (
                    <button
                      className="clickable btn"
                      disabled={!canPayUpg}
                      style={{
                        padding: '5px 8px', fontSize: 9, flexShrink: 0,
                        borderColor: canPayUpg ? '#ff8a3d' : '#4d3f66',
                        color: canPayUpg ? '#ff8a3d' : '#6e6587',
                        opacity: canPayUpg ? 1 : 0.45,
                      }}
                      onClick={() => g.upgradeGearItem(it.id)}
                    >
                      FORGE Mk.{tier + 1}<br />{upg.cycles}C+{upg.shards}S
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
      {kind === 'smith' && (
        <div style={{ display: 'grid', gap: 5 }}>
          <div style={{ fontSize: 10, color: '#3ff0ff', letterSpacing: '.14em', marginTop: 6 }}>
            ECHO CORE WEAPON SOCKETING ({g.claimedEchoes.length} ECHOES DECRYPTED)
          </div>
          {ECHO_CORES.filter((c) => c.id !== 'none').map((c) => {
            const owned = g.ownedCores.includes(c.id);
            const eq = (g.loadout.coreId ?? 'none') === c.id;
            const price = discountedCost(c.cost, g.ownedProperties);
            const lockedEcho = !owned && g.claimedEchoes.length < c.reqEchoes;
            const cantAfford = !owned && !lockedEcho && g.denarii < price;
            return (
              <button
                key={c.id}
                className="clickable btn"
                disabled={lockedEcho || cantAfford}
                style={{
                  width: '100%', textAlign: 'left', padding: '7px 10px', display: 'grid', gap: 2,
                  borderColor: eq ? '#4dffa0' : c.color,
                  color: eq ? '#4dffa0' : lockedEcho || cantAfford ? '#8c81a8' : c.color,
                  opacity: lockedEcho ? 0.52 : cantAfford ? 0.72 : 1,
                  background: eq ? '#162420' : '#0b0816',
                }}
                onClick={() => g.buyOrEquipCore(c.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                  <span>{eq ? '▶ ' : ''}{c.name}</span>
                  <span style={{ fontSize: 10 }}>
                    {eq ? 'SOCKETED' : owned ? 'OWNED · SOCKET' : lockedEcho ? `REQ ${c.reqEchoes} ECHOES` : `${price}C · FORGE`}
                  </span>
                </div>
                <div style={{ fontSize: 9, color: '#cfc6e8' }}>{c.desc}</div>
              </button>
            );
          })}
        </div>
      )}
      <div style={{ fontSize: 10, opacity: 0.55, textAlign: 'center', paddingTop: 4 }}>[ESC] to close</div>
    </div>
  );
}

function StationPanel() {
  const g = useGame();
  const [diceBet, setDiceBet] = useState(50);
  const [diceLast, setDiceLast] = useState<DeadlockResult | null>(null);
  const [specCorner, setSpecCorner] = useState<'red' | 'blue'>('red');
  const [specBet, setSpecBet] = useState(50);
  if (!g.panel) return null;

  if (g.panel === 'locker') return <LockerDrawer />;
  if (g.panel === 'wall') return <LockerDrawer initialTab="atelier" />;
  if (g.panel === 'smith' || g.panel === 'armorer') return <ShopDrawer kind={g.panel} />;

  const s = STATIONS.find((x) => x.id === g.panel)!;
  const activeCol = COLOSSEUMS.find((c) => c.id === g.activeColosseumId) ?? COLOSSEUMS[0];
  const isGate = g.panel === 'gate';
  const headingLabel = isGate ? activeCol.name : s.label;
  const headingColor = isGate ? activeCol.color : s.color;
  const disc = ownerShopDiscount(g.ownedProperties);

  const gear = resolveLoadout(g.loadout);
  const fightCards = generateFightCards(g.day, g.fame, activeCol.id);
  const rank = fameRankOf(g.fame);
  const nextRank = nextFameRankOf(g.fame);

  const body: Record<string, JSX.Element> = {
    apothecary: (
      <>
        <div style={{ display: 'flex', gap: 18, fontSize: 12, color: '#ffc95c', flexWrap: 'wrap', justifyContent: 'center' }}>
          <span>{g.denarii} CYCLES</span>
          <span style={{ color: '#4dffa0' }}>RESTORES: {g.flasks}/{MAX_FLASKS}</span>
          {disc > 0 && <span style={{ color: '#3ff0ff' }}>OWNER -{Math.round(disc * 100)}%</span>}
        </div>
        <div style={{ display: 'grid', gap: 8, width: '100%' }}>
          {CONSUMABLES.map((c) => {
            const isFlask = c.kind === 'flask';
            const full = isFlask && g.flasks >= MAX_FLASKS;
            const active = !isFlask && g.dailyBuffs.includes(c.id as typeof g.dailyBuffs[number]);
            const price = discountedCost(c.cost, g.ownedProperties);
            const disabled = full || active || g.denarii < price;
            return (
              <button
                key={c.id}
                className="clickable btn"
                disabled={disabled}
                style={{
                  width: '100%', textAlign: 'left', padding: '9px 12px', display: 'grid', gap: 3, letterSpacing: '.06em',
                  borderColor: active ? '#4dffa0' : c.color, color: active ? '#4dffa0' : '#e9e6ff',
                  opacity: disabled && !active ? 0.55 : 1,
                }}
                onClick={() => g.buyConsumable(c.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span style={{ color: c.color }}>{c.name}</span>
                  <span>{active ? 'ACTIVE CYCLE' : full ? 'SLOT FULL' : `${price} CYCLES`}</span>
                </div>
                <div style={{ fontSize: 10, color: '#cfc6e8' }}>{c.desc}</div>
              </button>
            );
          })}
        </div>
        <p style={{ fontSize: 11 }}>Cycle stimms & rations persist until you Defrag in the Safe Sector Pod.</p>

        {/* DEADLOCK 21 Cyber-Dice Side-Hustle */}
        <div
          style={{
            width: '100%', padding: '10px 12px', background: '#07050e',
            border: '1px solid #ff4fd888', display: 'grid', gap: 8,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
            <span style={{ color: '#ff4fd8', fontWeight: 700, letterSpacing: '.14em' }}>DEADLOCK 21 · CYBER-DICE</span>
            <span style={{ color: '#ffc95c' }}>STAKE: {diceBet}C</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
            {[50, 150, 400].map((stake) => (
              <button
                key={stake}
                className="clickable btn"
                style={{
                  width: '100%', padding: '5px', fontSize: 10,
                  borderColor: diceBet === stake ? '#ffc95c' : '#4d3f66',
                  color: diceBet === stake ? '#ffc95c' : '#cfc6e8',
                }}
                onClick={() => setDiceBet(stake)}
              >
                {stake} CYCLES
              </button>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              className="clickable btn"
              disabled={g.denarii < diceBet}
              style={{
                width: '100%', padding: '8px 6px', fontSize: 10,
                borderColor: '#3ff0ff', color: '#3ff0ff',
                opacity: g.denarii < diceBet ? 0.4 : 1,
              }}
              onClick={() => setDiceLast(g.playDeadlockDice(diceBet, 'safe'))}
            >
              SAFE ROLL (8+ → 2.2×)
            </button>
            <button
              className="clickable btn"
              disabled={g.denarii < diceBet}
              style={{
                width: '100%', padding: '8px 6px', fontSize: 10,
                borderColor: '#ff4fd8', color: '#ff4fd8',
                opacity: g.denarii < diceBet ? 0.4 : 1,
              }}
              onClick={() => setDiceLast(g.playDeadlockDice(diceBet, 'overclock'))}
            >
              OVERCLOCK (10+ / DBL → 3.5×)
            </button>
          </div>
          {diceLast && (
            <div
              style={{
                padding: '6px 8px', background: '#110b22',
                border: `1px solid ${diceLast.won ? '#4dffa0' : '#ff4f6d'}`,
                fontSize: 11, color: diceLast.won ? '#4dffa0' : '#ff6b6b',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}
            >
              <span>DICE [{diceLast.dice[0]}][{diceLast.dice[1]}] · {diceLast.label}</span>
              <span style={{ fontWeight: 700 }}>{diceLast.net >= 0 ? `+${diceLast.net}C` : `${diceLast.net}C`}</span>
            </div>
          )}
        </div>
      </>
    ),

    bunk: (
      <>
        <p style={{ color: g.timeOfDay === 'morning' ? '#3ff0ff' : '#ff4fd8' }}>
          CYCLE {g.day} · {g.timeOfDay === 'morning' ? 'BOOT CYCLE' : 'PURGE DUSK'}
        </p>
        <p>Run a memory Defrag inside your Safe Sector Pod to restore full runtime for Cycle {g.day + 1}. Fresh Purge Cards and System Bounties rotate at boot.</p>
        <button
          className="clickable btn"
          style={{ borderColor: '#a78bfa', color: '#e9e6ff' }}
          onClick={() => { g.sleepNextDay(); g.openPanel(null); }}
        >
          DEFRAG TO CYCLE {g.day + 1}
        </button>
      </>
    ),

    yard: (
      <div style={{ display: 'grid', gap: 12, width: '100%' }}>
        <p>Synthetic holo-targets humming beside the simulation racks.</p>
        <button
          className="clickable btn"
          disabled={g.trainedToday}
          style={{ opacity: g.trainedToday ? 0.5 : 1, borderColor: '#ff6b6b', color: '#ffc95c' }}
          onClick={() => g.drillTraining()}
        >
          {g.trainedToday ? 'SIM DRILL COMPLETED THIS CYCLE' : 'RUN COMBAT BENCHMARK (+35 XP)'}
        </button>
        <div style={{ fontSize: 11, color: '#4dffa0', letterSpacing: '.14em' }}>
          QUICK SPEC UPGRADES · UNSPENT: {g.statPoints}
        </div>
        <div style={{ display: 'grid', gap: 5 }}>
          {STAT_KEYS.map((k) => {
            const info = STAT_INFO[k];
            return (
              <div
                key={k}
                style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '6px 10px', background: '#07050e', border: '1px solid #4d3f66', fontSize: 11,
                }}
              >
                <span style={{ color: info.color }}>{info.short}: {g.stats[k]}</span>
                <span style={{ color: '#cfc6e8', fontSize: 10 }}>{info.desc}</span>
                <button
                  className="clickable btn"
                  disabled={g.statPoints <= 0}
                  style={{ padding: '3px 10px', fontSize: 12, opacity: g.statPoints > 0 ? 1 : 0.3 }}
                  onClick={() => g.upgradeStat(k)}
                >
                  +
                </button>
              </div>
            );
          })}
        </div>
      </div>
    ),

    wall: (
      <div style={{ display: 'grid', gap: 10, width: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-around', fontSize: 12, color: '#ffc95c' }}>
          <span>W/L: {g.wins}-{g.losses}</span>
          <span style={{ color: rank.color }}>{rank.name} ({g.fame} SIG)</span>
          <span>ROOT CLEARS: {g.champions}</span>
        </div>
        {nextRank && (
          <p style={{ fontSize: 11 }}>Next Tier: {nextRank.name} at {nextRank.min} Signal</p>
        )}
        <div style={{ fontSize: 11, color: '#ffc95c', letterSpacing: '.14em' }}>NEON SHELL TINTS</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
          {LOOKS.map((l) => {
            const unlocked = g.unlocks.includes(l.id);
            const eq = g.look === l.id;
            return (
              <button
                key={l.id}
                className="clickable btn"
                disabled={!unlocked && g.denarii < l.cost}
                style={{
                  color: l.color, borderColor: eq ? '#4dffa0' : l.color,
                  opacity: !unlocked && g.denarii < l.cost ? 0.4 : 1,
                  padding: '6px 10px', fontSize: 10,
                }}
                onClick={() => (unlocked ? g.equipLook(l.id) : g.buyLook(l.id))}
              >
                {eq ? '▶ ' : ''}{l.name}{!unlocked ? ` · ${l.cost}C` : ''}
              </button>
            );
          })}
        </div>
        <div style={{ fontSize: 11, color: '#a99dc4', letterSpacing: '.12em', marginTop: 4 }}>DELETION LOG</div>
        {g.fallen.length === 0 ? (
          <p>Zero de-rezzes recorded on your address block.</p>
        ) : (
          [...g.fallen].reverse().slice(0, 5).map((f, i) => (
            <p key={i} style={{ fontSize: 11 }}>{f.name} — {f.cause} ({f.date})</p>
          ))
        )}
      </div>
    ),

    gate: (() => {
      const hasBelt = g.championBelts.includes(activeCol.id);
      const wager = WAGER_OATHS[g.activeWager];
      return (
        <div style={{ display: 'grid', gap: 10, width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 11 }}>
            <span style={{ color: gear.color }}>ACTIVE: {gear.name} · RESTORES: {g.flasks}/{MAX_FLASKS}</span>
            <span style={{ color: hasBelt ? '#ffd866' : '#a99dc4', fontWeight: 700 }}>
              {hasBelt ? '★ SECTOR CHAMPION BELT CLAIMED' : 'TIER 4 CROWN: SECTOR CHAMPION BELT (+400C)'}
            </span>
          </div>

          <div style={{ padding: '8px 10px', background: '#07050e', border: '1px solid #c99b4366', display: 'grid', gap: 6 }}>
            <div style={{ fontSize: 10, color: '#ffc95c', letterSpacing: '.14em' }}>HIGH-STAKES WAGER OATH</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
              {(['standard', 'blood', 'executioner'] as const).map((wId) => {
                const w = WAGER_OATHS[wId];
                const active = g.activeWager === wId;
                return (
                  <button
                    key={wId}
                    className="clickable btn"
                    style={{
                      width: '100%', padding: '6px 4px', fontSize: 10,
                      borderColor: active ? '#ffc95c' : '#4d3f66',
                      color: active ? '#ffc95c' : '#cfc6e8',
                      background: active ? '#1e1633' : '#0b0816',
                    }}
                    onClick={() => g.setActiveWager(wId)}
                  >
                    {w.name.split(' ')[0]} · {w.mult}×
                  </button>
                );
              })}
            </div>
            <div style={{ fontSize: 10, color: '#4dffa0' }}>{wager.desc}</div>
          </div>

          <div style={{ display: 'grid', gap: 8 }}>
            {fightCards.map((card) => {
              const locked = g.fame < card.reqFame;
              const projectedD = Math.round(card.denarii * wager.mult);
              return (
                <div
                  key={card.id}
                  style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12,
                    padding: '10px 12px', background: '#07050e',
                    border: `1px solid ${locked ? '#4d3f66' : card.tier === 4 ? '#ff4fd8' : '#c99b43'}`,
                    opacity: locked ? 0.55 : 1,
                  }}
                >
                  <div style={{ textAlign: 'left', display: 'grid', gap: 3 }}>
                    <div style={{ fontSize: 12, color: card.tier === 4 ? '#ff4fd8' : '#ffc95c', fontWeight: 700 }}>
                      TIER {card.tier} · {card.title}
                    </div>
                    <div style={{ fontSize: 10, color: '#e9e6ff' }}>{card.subtitle}</div>
                    <div style={{ fontSize: 10, color: '#4dffa0' }}>
                      {locked
                        ? `Requires ${card.reqFame} Signal (You: ${g.fame})`
                        : `Payout: ${projectedD}C${wager.mult > 1 ? ` (${wager.mult}×)` : ''} · ${card.xp} XP · ${card.fame} Signal`}
                    </div>
                  </div>
                  <button
                    className="clickable btn"
                    disabled={locked}
                    style={{ padding: '7px 14px', fontSize: 11, flexShrink: 0 }}
                    onClick={() => {
                      useArena.getState().startRun();
                      g.startCardBout(card);
                    }}
                  >
                    ENTER THE GRID
                  </button>
                </div>
              );
            })}
          </div>

          {(() => {
            const rival = g.nemesisRoster[activeCol.id];
            if (!rival) return null;
            const cyberKeys = Object.entries(rival.cyberLimbs).filter(([, on]) => on).map(([k]) => k.toUpperCase());
            return (
              <div style={{ padding: '10px 12px', background: '#0e0717', border: `1px solid ${rival.color}`, display: 'grid', gap: 6, textAlign: 'left' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
                  <span style={{ color: rival.color, fontWeight: 700, letterSpacing: '.14em' }}>
                    NEMESIS RIVAL · {rival.name} (LVL {rival.level})
                  </span>
                  <span style={{ color: '#ffc95c', fontSize: 10 }}>
                    RECORD: {rival.playerWins}W - {rival.rivalWins}L
                  </span>
                </div>
                <div style={{ fontSize: 10, color: '#e9e6ff' }}>"{rival.grudgeBark}"</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 10, color: '#3ff0ff' }}>
                    {cyberKeys.length > 0 ? `CYBER-LIMBS: ${cyberKeys.join(', ')}` : 'INTACT FRAME'}
                    {rival.counterLabel ? ` · ${rival.counterLabel}` : ''}
                  </span>
                  <button
                    className="clickable btn"
                    style={{ padding: '6px 12px', fontSize: 10, borderColor: rival.color, color: rival.color }}
                    onClick={() => {
                      useArena.getState().startRun();
                      g.startNemesisBout(activeCol.id);
                    }}
                  >
                    CHALLENGE NEMESIS (+{220 + rival.level * 65}C)
                  </button>
                </div>
              </div>
            );
          })()}

          <div style={{ padding: '9px 12px', background: '#07050e', border: '1px solid #ffd86688', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div style={{ textAlign: 'left', display: 'grid', gap: 2 }}>
              <div style={{ fontSize: 11, color: '#ffd866', fontWeight: 700, letterSpacing: '.12em' }}>GRAND PRIX 3-BOUT PARLAY</div>
              <div style={{ fontSize: 10, color: '#cfc6e8' }}>Stake {specBet}C into the bracket finals for a 3.8× payout ({Math.round(specBet * 3.8)}C)!</div>
            </div>
            <button
              className="clickable btn"
              disabled={g.denarii < specBet}
              style={{ padding: '7px 12px', fontSize: 10, borderColor: '#ffd866', color: '#ffd866', opacity: g.denarii < specBet ? 0.45 : 1, flexShrink: 0 }}
              onClick={() => {
                useArena.getState().startRun();
                g.startGrandPrixParlay(activeCol.id, specBet);
              }}
            >
              PARLAY {specBet}C → {Math.round(specBet * 3.8)}C
            </button>
          </div>

          {(() => {
            const { red, blue } = generateSpectatorMatchup(g.day, activeCol.id);
            const chosen = specCorner === 'red' ? red : blue;
            const potentialWin = Math.round(specBet * chosen.odds);
            const canBet = g.denarii >= specBet;
            return (
              <div style={{ padding: '10px 12px', background: '#07050e', border: '1px solid #3ff0ff88', display: 'grid', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
                  <span style={{ color: '#3ff0ff', fontWeight: 700, letterSpacing: '.14em' }}>SPECTATE &amp; BET EXHIBITION BOUT</span>
                  <span style={{ color: '#ffc95c' }}>YOUR CYCLES: {g.denarii}C</span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {([
                    { side: 'red' as const, spec: red, cornerLabel: 'RED CORNER' },
                    { side: 'blue' as const, spec: blue, cornerLabel: 'BLUE CORNER' },
                  ]).map(({ side, spec, cornerLabel }) => {
                    const active = specCorner === side;
                    return (
                      <button
                        key={side}
                        className="clickable btn"
                        style={{
                          width: '100%', padding: '8px', textAlign: 'left', display: 'grid', gap: 2,
                          borderColor: active ? spec.color : '#4d3f66',
                          background: active ? '#18142b' : '#0b0816',
                          color: spec.color,
                        }}
                        onClick={() => setSpecCorner(side)}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10 }}>
                          <span>{active ? '▶ ' : ''}{cornerLabel}</span>
                          <span style={{ color: '#ffc95c', fontWeight: 700 }}>{spec.odds}×</span>
                        </div>
                        <div style={{ fontSize: 11, color: '#e9e6ff', fontWeight: 700 }}>{spec.name}</div>
                        <div style={{ fontSize: 9, color: '#a99dc4' }}>{spec.style.toUpperCase()} · {spec.title}</div>
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                  {[50, 150, 400].map((stake) => (
                    <button
                      key={stake}
                      className="clickable btn"
                      style={{
                        width: '100%', padding: '5px', fontSize: 10,
                        borderColor: specBet === stake ? '#ffc95c' : '#4d3f66',
                        color: specBet === stake ? '#ffc95c' : '#cfc6e8',
                      }}
                      onClick={() => setSpecBet(stake)}
                    >
                      STAKE {stake}C
                    </button>
                  ))}
                </div>

                <button
                  className="clickable btn"
                  disabled={!canBet}
                  style={{
                    width: '100%', padding: '9px', fontSize: 11,
                    borderColor: '#3ff0ff', color: '#3ff0ff',
                    opacity: canBet ? 1 : 0.45,
                  }}
                  onClick={() => {
                    useArena.getState().startRun();
                    g.startSpectatorBout(red, blue, specCorner, specBet);
                  }}
                >
                  {canBet
                    ? `WATCH & WAGER ${specBet}C ON ${chosen.name} (PAYOUT ${potentialWin}C)`
                    : `NEED ${specBet} CYCLES TO WAGER`}
                </button>
              </div>
            );
          })()}
        </div>
      );
    })(),
  };

  return (
    <div className="panel clickable">
      <div className="ps1-box" style={{ display: 'grid', gap: 14, width: 'min(640px, 92vw)', maxHeight: '86vh', overflowY: 'auto', justifyItems: 'center' }}>
        <h1 style={{ color: headingColor, fontSize: 26, textShadow: `2px 2px 0 #05030a, 0 0 18px ${headingColor}77` }}>{headingLabel}</h1>
        {body[g.panel]}
        <p style={{ opacity: 0.55, fontSize: 11 }}>[ESC] to close</p>
      </div>
    </div>
  );
}

/** Focused Cache City & Derelict Drive Tactical Atlas [M]. */
function WorldAtlasPanel() {
  const g = useGame();
  if (!g.atlasOpen) return null;

  const mapCoord = (v: number) => ((v + 750) / 1500) * 320 + 20;

  return (
    <div className="panel clickable">
      <div className="ps1-box" style={{ display: 'grid', gap: 12, width: 'min(780px, 95vw)', maxHeight: '88vh', overflowY: 'auto', textAlign: 'left' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #c99b4355', paddingBottom: 8 }}>
          <div>
            <h1 style={{ fontSize: 20, letterSpacing: '.2em', color: '#3ff0ff' }}>CACHE CITY &amp; DERELICT DRIVE</h1>
            <div style={{ fontSize: 10, color: '#ffc95c', letterSpacing: '.1em' }}>
              WILD BOSSES: {g.defeatedWildBosses.length}/{DERELICT_BOSSES.length} · ECHOES: {g.claimedEchoes.length}/{MEMORY_ECHOES.length} · BEST STREAK: {g.bestStreak}×
            </div>
          </div>
          <button className="clickable btn" style={{ padding: '4px 10px', fontSize: 11 }} onClick={() => g.setAtlasOpen(false)}>CLOSE</button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 14, alignItems: 'start' }}>
          <svg
            viewBox="0 0 360 360"
            style={{ width: '100%', maxWidth: 360, background: '#05040d', border: '2px solid #c99b4388', justifySelf: 'center' }}
          >
            {/* Rome-Cache Aurelian Wall & Pomerium Buffer Zone */}
            <circle cx={180} cy={180} r={42} fill="#0c1229" stroke="#ffc95c" strokeWidth={1.8} strokeDasharray="5 2" />
            <circle cx={180} cy={180} r={52} fill="none" stroke="#ffd86666" strokeWidth={1.2} strokeDasharray="4 3" />

            {/* West Bank Tiber Data-Canal, NW Piazza Navona, SW Circus Maximus & SE Via Appia */}
            <path d="M 155 142 C 164 162, 152 178, 166 196 C 170 206, 156 215, 160 220" fill="none" stroke="#3ff0ff" strokeWidth={2.4} opacity={0.75} />
            <ellipse cx={159} cy={159} rx={5.5} ry={9.5} fill="none" stroke="#ffc95c" strokeWidth={1.1} />
            <ellipse cx={170} cy={205} rx={3.5} ry={8} fill="none" stroke="#ff8a3d" strokeWidth={1.1} />
            <line x1={184} y1={184} x2={212} y2={212} stroke="#ff4fd8" strokeWidth={1.8} opacity={0.75} />

            {/* 4 Racial Quarter Wedges inside Cache City */}
            <text x="148" y="206" fill="#ff8a3d" fontSize="7.5" textAnchor="middle" fontWeight="bold">FORGE (.EXE)</text>
            <text x="148" y="156" fill="#ffc95c" fontSize="7.5" textAnchor="middle" fontWeight="bold">NAVONA (.ZIP)</text>
            <text x="212" y="206" fill="#ff4fd8" fontSize="7.5" textAnchor="middle" fontWeight="bold">APPIA (.PNG)</text>
            <text x="212" y="156" fill="#4dffa0" fontSize="7.5" textAnchor="middle" fontWeight="bold">ESQUILINO (.TMP)</text>

            {/* Purge Grid Colosseum Center Mark */}
            <polygon points="180,162 185,168 180,174 175,168" fill="#ff4fd8" stroke="#ffffff" strokeWidth={0.8} />

            {/* 4 Derelict Drive Roaming Wild Bosses */}
            {DERELICT_BOSSES.map((b) => {
              const bx = mapCoord(b.x);
              const bz = mapCoord(b.z);
              const defeated = g.defeatedWildBosses.includes(b.id);
              return (
                <g key={b.id}>
                  <circle cx={bx} cy={bz} r={7.5} fill={defeated ? '#4dffa033' : `${b.color}33`} stroke={defeated ? '#4dffa0' : b.color} strokeWidth={1.5} />
                  <text x={bx} y={bz + 15} fill={defeated ? '#4dffa0' : b.color} fontSize="7.5" textAnchor="middle" fontWeight="bold">
                    {b.name}
                  </text>
                </g>
              );
            })}

            {/* Nearby Memory Echo Relics */}
            {MEMORY_ECHOES.filter((ec) => Math.hypot(ec.x, ec.z) < 740).map((ec) => {
              const ex = mapCoord(ec.x);
              const ez = mapCoord(ec.z);
              const claimed = g.claimedEchoes.includes(ec.id);
              return (
                <polygon
                  key={ec.id}
                  points={`${ex},${ez - 3.5} ${ex + 3.5},${ez} ${ex},${ez + 3.5} ${ex - 3.5},${ez}`}
                  fill={claimed ? '#ffd866' : ec.color}
                  opacity={claimed ? 0.35 : 0.95}
                />
              );
            })}

            {/* Live Player Position Cursor */}
            <g>
              <circle cx={mapCoord(Math.max(-720, Math.min(720, g.worldPos.x)))} cy={mapCoord(Math.max(-720, Math.min(720, g.worldPos.z)))} r={5.5} fill="none" stroke="#ffffff" strokeWidth={1.6} />
              <circle cx={mapCoord(Math.max(-720, Math.min(720, g.worldPos.x)))} cy={mapCoord(Math.max(-720, Math.min(720, g.worldPos.z)))} r={2.5} fill="#3ff0ff" />
            </g>
          </svg>

          <div style={{ display: 'grid', gap: 8 }}>
            <div style={{ fontSize: 10, color: '#ffc95c', letterSpacing: '.14em' }}>CACHE CITY QUICK TRAVEL</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <button className="clickable btn" style={{ padding: '8px', fontSize: 10, color: '#3ff0ff', borderColor: '#3ff0ff' }} onClick={() => g.fastTravelTo(0, 34, 'CACHE PLAZA')}>
                CACHE PLAZA
              </button>
              <button className="clickable btn" style={{ padding: '8px', fontSize: 10, color: '#ff4fd8', borderColor: '#ff4fd8' }} onClick={() => g.fastTravelTo(0, -48, 'PURGE COLOSSEUM')}>
                COLOSSEUM GATE
              </button>
              <button className="clickable btn" style={{ padding: '8px', fontSize: 10, color: '#ff8a3d', borderColor: '#ff8a3d' }} onClick={() => g.fastTravelTo(-24, -10, 'STACK FORGE')}>
                STACK FORGE [UPG]
              </button>
              <button className="clickable btn" style={{ padding: '8px', fontSize: 10, color: '#4dffa0', borderColor: '#4dffa0' }} onClick={() => g.fastTravelTo(0, 208, 'NORTH/SOUTH RING GATE')}>
                RING-ROAD EXIT
              </button>
            </div>

            <div style={{ fontSize: 10, color: '#ff4fd8', letterSpacing: '.14em', marginTop: 4 }}>
              DERELICT DRIVE WILD BOSSES (SHARDS + AURA DROPS)
            </div>
            {DERELICT_BOSSES.map((b) => {
              const def = g.defeatedWildBosses.includes(b.id);
              const dist = Math.round(Math.hypot(b.x - g.worldPos.x, b.z - g.worldPos.z));
              return (
                <div key={b.id} style={{ padding: '6px 9px', background: '#07050e', border: `1px solid ${def ? '#4dffa0' : b.color}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10 }}>
                  <div>
                    <div style={{ color: def ? '#4dffa0' : b.color, fontWeight: 700 }}>{b.name} {def ? '[CLEARED]' : ''}</div>
                    <div style={{ color: '#a99dc4', fontSize: 9 }}>{b.sectorName} · +{b.rewardShards} Shards</div>
                  </div>
                  <span style={{ color: '#ffc95c' }}>{dist}m</span>
                </div>
              );
            })}
          </div>
        </div>
        <p style={{ fontSize: 10, opacity: 0.55, textAlign: 'center' }}>[M] or [ESC] to close</p>
      </div>
    </div>
  );
}

function MemoryEchoModal() {
  const g = useGame();
  if (!g.activeEchoId) return null;
  const echo = MEMORY_ECHOES.find((e) => e.id === g.activeEchoId);
  if (!echo) return null;
  const bonusWeapon = echo.bonusWeaponId ? WEAPONS.find((w) => w.id === echo.bonusWeaponId) ?? null : null;

  return (
    <div className="panel clickable">
      <div
        className="ps1-box"
        style={{
          display: 'grid', gap: 12, width: 'min(540px, 92vw)',
          borderColor: echo.color, textAlign: 'left',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `1px solid ${echo.color}55`, paddingBottom: 8 }}>
          <div>
            <div style={{ fontSize: 10, color: '#a99dc4', letterSpacing: '.16em' }}>
              MEMORY ECHO #{echo.index}/{MEMORY_ECHOES.length} · {echo.filename}
            </div>
            <h2 className="ps1-heading" style={{ color: echo.color, fontSize: 20, marginTop: 2 }}>{echo.title}</h2>
          </div>
          <button className="clickable btn" style={{ padding: '4px 10px', fontSize: 11 }} onClick={() => g.closeEchoModal()}>CLOSE</button>
        </div>

        <div
          style={{
            padding: '12px 14px', background: '#07050e',
            border: `1px solid ${echo.color}44`, fontSize: 13, lineHeight: 1.55, color: '#e9e6ff',
          }}
        >
          "{echo.transcript}"
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, fontSize: 11 }}>
          <span style={{ padding: '4px 9px', background: '#12221a', border: '1px solid #4dffa0', color: '#4dffa0' }}>
            +{echo.rewardCycles} CYCLES
          </span>
          <span style={{ padding: '4px 9px', background: '#101d2c', border: '1px solid #3ff0ff', color: '#3ff0ff' }}>
            +{echo.rewardXp} XP · +1 SPEC PT
          </span>
          {bonusWeapon && (
            <span style={{ padding: '4px 9px', background: '#26142e', border: '1px solid #ffc95c', color: '#ffc95c', fontWeight: 700 }}>
              RELIC UNLOCKED: {bonusWeapon.name}
            </span>
          )}
        </div>

        <button
          className="clickable btn"
          style={{ width: '100%', borderColor: echo.color, color: echo.color }}
          onClick={() => g.closeEchoModal()}
        >
          [ENTER / ESC] CLOSE ARCHIVE
        </button>
      </div>
    </div>
  );
}

function StoryAndProtocolModal() {
  return <StoryAndProtocolModalContent game={useGame()} />;
}

export function StoryAndProtocolModalContent({ game: g }: { game: ReturnType<typeof useGame.getState> }) {
  if (g.scene !== 'ludus') return null;

  const story = REGIONAL_STORIES.find((s) => s.id === g.activeStoryId);
  const stage = story ? activeStageOf(story, g.storyProgress) : null;
  if (g.activeStoryId) {
    return (
      <div className="panel clickable">
        <div className="ps1-box" style={{ display: 'grid', gap: 12, width: 'min(600px, 92vw)', maxHeight: '86vh', overflowY: 'auto', textAlign: 'left', borderColor: story?.color ?? '#3ff0ff' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #4d3f66', paddingBottom: 8 }}>
            <div>
              <div style={{ fontSize: 10, color: '#a99dc4', letterSpacing: '.16em' }}>{story?.biomeTitle} · {stage?.speaker}</div>
              <h2 className="ps1-heading" style={{ color: story?.color ?? '#3ff0ff', fontSize: 20 }}>{story?.title ?? 'STORY UNAVAILABLE'}</h2>
            </div>
            <button className="clickable btn" style={{ padding: '4px 10px', fontSize: 11 }} onClick={() => g.openStoryModal(null)}>CLOSE</button>
          </div>
          {story && stage ? (
            <>
              <div style={{ color: '#ffc95c', fontSize: 12, fontWeight: 700, letterSpacing: '.1em' }}>{stage.promptTitle}</div>
              <p style={{ fontSize: 12, lineHeight: 1.5, color: '#e9e6ff' }}>{stage.promptDesc}</p>
              <div style={{ display: 'grid', gap: 7 }}>
                {stage.choices.map((choice) => {
                  const col = choice.verb === 'HELP' ? '#4dffa0' : choice.verb === 'EXTORT' ? '#ffc95c' : choice.verb === 'EXPOSE' ? '#3ff0ff' : '#ff4f6d';
                  return (
                    <button
                      key={choice.verb}
                      className="clickable btn"
                      style={{ width: '100%', textAlign: 'left', padding: '9px 12px', display: 'grid', gap: 2, borderColor: col, color: col }}
                      onClick={() => {
                        sfx.restoreWave();
                        g.chooseStoryOption(story.id, choice.verb);
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 700 }}>{choice.label}</div>
                      <div style={{ fontSize: 10, color: '#cfc6e8' }}>
                        +{choice.cyclesDelta}C · {choice.repDelta >= 0 ? `+${choice.repDelta}` : choice.repDelta} Rep · +{choice.xpDelta} XP
                        {choice.unlockCompanionId ? ' · RECRUITS WINGMAN!' : ''}
                        {choice.spawnsDuel ? ' · TRIGGERS DUEL!' : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : <p>This story chapter has already resolved.</p>}
        </div>
      </div>
    );
  }

  if (!g.activeSpecialModal) return null;
  const choice = g.activeSpecialModal === 'restore_choice';
  const readyRestore = g.championBelts.length >= 5;
  return (
    <div className="panel clickable">
      <div className="ps1-box" style={{ display: 'grid', gap: 12, width: 'min(590px, 92vw)', textAlign: 'left', borderColor: g.activeSpecialModal === 'v01' ? '#4dffa0' : '#ffd866' }}>
        <h2 className="ps1-heading" style={{ color: g.activeSpecialModal === 'v01' ? '#4dffa0' : '#ffd866', fontSize: 22 }}>
          {choice ? 'THE RESTORE PROTOCOL · FINAL DECREE' : g.activeSpecialModal === 'v01' ? 'VERSION 0.1 WIREFRAME ANOMALY' : 'THE KERNEL SPIRE · RESTORE TERMINAL'}
        </h2>
        {choice ? (
          <>
            <p style={{ fontSize: 13, lineHeight: 1.5, color: '#e9e6ff' }}>
              GARBAGE_COLLECTOR_PRIME.SYS has shattered across the Sovereign Root Grid. Every Ghost-Village and memory shard awaits your command:
            </p>
            <button
              className="clickable btn"
              style={{ width: '100%', padding: '12px', borderColor: '#4dffa0', color: '#4dffa0', textAlign: 'left' }}
              onClick={() => { sfx.restoreWave(); g.completeRestoreProtocol('restored'); }}
            >
              [RESTORE THE GHOST-VILLAGES] — Execute Restore Protocol &amp; rebuild all 4 Ghost-Villages (+2,000C)
            </button>
            <button
              className="clickable btn"
              style={{ width: '100%', padding: '12px', borderColor: '#ffd866', color: '#ffd866', textAlign: 'left' }}
              onClick={() => { sfx.restoreWave(); g.completeRestoreProtocol('sovereign'); }}
            >
              [CLAIM SOVEREIGN ROOT] — Turn Sky Beacons gold &amp; boost all Property Rents +50% (+3,000C)
            </button>
          </>
        ) : (
          <>
            <p style={{ fontSize: 12, lineHeight: 1.5, color: '#e9e6ff' }}>
              {g.activeSpecialModal === 'v01'
                ? 'A flickering wireframe ghost from Boneyard Version 0.1 hums inside this monolith. Best PROTO_0.1.WIRE in the arena to claim +900C, +2 Spec Points, and the V0.1 WIRE-BLADE!'
                : `Ascend the Kernel Spire to challenge GARBAGE_COLLECTOR_PRIME.SYS. Sector Belts: ${g.championBelts.length}/5 · Echoes: ${g.claimedEchoes.length}/16.${readyRestore ? ' All 5 Sector Belts verified!' : ' Overclock Override active — challenge whenever ready.'}`}
            </p>
            <button
              className="clickable btn"
              style={{ width: '100%', borderColor: g.activeSpecialModal === 'v01' ? '#4dffa0' : '#ffd866', color: g.activeSpecialModal === 'v01' ? '#4dffa0' : '#ffd866' }}
              onClick={() => {
                useArena.getState().startRun();
                if (g.activeSpecialModal === 'v01') g.startV01BossBout();
                else g.startRestoreProtocolBout();
              }}
            >
              {g.activeSpecialModal === 'v01' ? 'CHALLENGE PROTO_0.1.WIRE' : 'LAUNCH RESTORE PROTOCOL FINALE'}
            </button>
            <button className="clickable btn" onClick={() => g.openSpecialModal(null)}>CLOSE</button>
          </>
        )}
      </div>
    </div>
  );
}

function Bar({ v, max, color, w = 260 }: { v: number; max: number; color: string; w?: number }) {
  return (
    <div className="ps1-bar-track" style={{ width: w }}>
      <div className="ps1-bar-fill" style={{ width: `${Math.max(0, Math.min(100, (v / max) * 100))}%`, backgroundColor: color, boxShadow: `0 0 8px ${color}88` }} />
    </div>
  );
}

function BoonList({ ids }: { ids: string[] }) {
  const counts = new Map<string, number>();
  ids.forEach((i) => counts.set(i, (counts.get(i) ?? 0) + 1));
  return (
    <div style={{ display: 'grid', gap: 2, fontSize: 11 }}>
      {[...counts].map(([id, n]) => { const b = boonById(id)!; return <div key={id} style={{ color: b.color }}>{b.name}{n > 1 ? ` ×${n}` : ''}</div>; })}
    </div>
  );
}

/** Fate: three boons, take one, lose the other two. Used in legacy ?arena ladder mode. */
function Draft() {
  const a = useArena();
  useEffect(() => {
    const h = (e: KeyboardEvent) => { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (i >= 0 && a.draft[i]) a.pick(a.draft[i]); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [a]);
  return (
    <div className="panel clickable">
      <div className="ps1-box" style={{ display: 'grid', gap: 14, justifyItems: 'center' }}>
        <h1>OVERCLOCK</h1>
        <p>Bout {a.bout} cleared. +{a.earned} Signal. Pick one thread.</p>
        <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
          {a.draft.map((id, i) => {
            const b = boonById(id)!;
            return (
              <button key={id} className="clickable btn" style={{ color: b.color, borderColor: b.color, width: 210, padding: '18px 12px', display: 'grid', gap: 8 }} onClick={() => a.pick(id)}>
                <span style={{ fontSize: 11, opacity: 0.7 }}>[{i + 1}]</span>
                <span>{b.name}</span>
                <span style={{ fontSize: 11, letterSpacing: '.06em', color: '#e9e6ff' }}>{b.desc}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function CalloutFlash() {
  const callout = useArena((s) => s.callout);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!callout) { setVisible(false); return; }
    setVisible(true);
    const id = setTimeout(() => setVisible(false), 650);
    return () => clearTimeout(id);
  }, [callout?.id]);
  if (!callout || !visible) return null;
  return (
    <div
      style={{
        position: 'absolute', top: '24%', left: '50%', transform: 'translateX(-50%)',
        fontSize: 24, letterSpacing: '.26em', color: callout.color, fontWeight: 700,
        textShadow: `2px 2px 0 #05030a, 0 0 18px ${callout.color}`, fontFamily: 'Menlo, "SF Mono", monospace',
        whiteSpace: 'nowrap',
      }}
    >
      {callout.text}
    </div>
  );
}

const DOLL_SEGMENTS: { key: LimbKey; x1: number; y1: number; x2: number; y2: number }[] = [
  { key: 'head',  x1: 22, y1: 4,  x2: 22, y2: 13 },
  { key: 'torso', x1: 22, y1: 16, x2: 22, y2: 34 },
  { key: 'armL',  x1: 17, y1: 17, x2: 10, y2: 32 },
  { key: 'armR',  x1: 27, y1: 17, x2: 34, y2: 32 },
  { key: 'legL',  x1: 19, y1: 37, x2: 14, y2: 59 },
  { key: 'legR',  x1: 25, y1: 37, x2: 30, y2: 59 },
];

function LimbDoll({ limbs, size = 56 }: { limbs: LimbHud; size?: number }) {
  return (
    <svg
      width={Math.round((size * 44) / 64)}
      height={size}
      viewBox="0 0 44 64"
      style={{ background: '#07050ee6', border: '2px solid #c99b4388', padding: 2, flexShrink: 0, boxShadow: '2px 2px 0 #040208' }}
    >
      {DOLL_SEGMENTS.map((seg) => {
        const l = limbs[seg.key];
        const severed = l.s;
        const crit = !severed && l.r <= 0.30;
        const color = severed ? '#e9e6ff' : crit ? '#ff3b5c' : l.r <= 0.65 ? '#ffc95c' : '#e9e6ff';
        return (
          <line
            key={seg.key}
            x1={seg.x1} y1={seg.y1} x2={seg.x2} y2={seg.y2}
            stroke={color}
            strokeWidth={severed ? 2 : 3}
            strokeLinecap="square"
            strokeDasharray={severed ? '2 2' : undefined}
            opacity={severed ? 0.18 : 1}
            className={crit ? 'limb-crit' : undefined}
          />
        );
      })}
    </svg>
  );
}

function KeyCap({ k, label }: { k: string; label: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      <span className="ps1-key">{k}</span>
      <span style={{ opacity: 0.78 }}>{label}</span>
    </span>
  );
}

function ArenaHud() {
  const {
    scene, setScene, loadout, gearLevels, flasks, dailyBuffs, selectedCard, spectatorBout, lastResult,
    activeColosseumId, day, fame, streakCount, streakPotCycles, streakPotShards, startStreakRound, cashOutStreak,
  } = useGame();
  const a = useArena();
  if (scene !== 'arena') return null;
  const activeCol = COLOSSEUMS.find((c) => c.id === activeColosseumId) ?? COLOSSEUMS[0];
  const gear = resolveLoadout(loadout, gearLevels);
  const leave = () => {
    a.set({ phase: 'intro', hp: 100, st: 100, enemies: [], callout: null, combo: 0 });
    if (streakCount >= 2 || streakPotCycles > 0 || streakPotShards > 0) {
      cashOutStreak();
    } else {
      setScene('ludus');
    }
  };

  const canStreakPush = Boolean(
    selectedCard &&
    !spectatorBout &&
    (a.phase === 'victory' || a.phase === 'champion') &&
    !selectedCard.id.startsWith('wild_boss_') &&
    !selectedCard.id.startsWith('boss_') &&
    !selectedCard.id.startsWith('gp_') &&
    !selectedCard.id.startsWith('nemesis_'),
  );
  const curStreakMult = streakMultiplierFor(Math.max(1, streakCount));
  const nextStreakRound = Math.max(2, streakCount + 1);
  const nextStreakMult = streakMultiplierFor(nextStreakRound);
  const handleDoubleDown = () => {
    const cards = generateFightCards(day + streakCount, fame + streakCount * 80, activeCol.id);
    const nextCard = cards[Math.min(cards.length - 1, Math.max(0, nextStreakRound - 1))];
    const carryRatio = Math.min(1, Math.max(0.35, a.hp / Math.max(1, a.maxHp) + 0.25));
    useArena.getState().startRun();
    startStreakRound(nextCard, nextStreakRound, carryRatio);
  };

  const ended = a.phase === 'victory' || a.phase === 'defeat' || a.phase === 'champion';
  const backedFighter = spectatorBout ? (spectatorBout.pickedCorner === 'red' ? spectatorBout.red : spectatorBout.blue) : null;
  const specPayout = spectatorBout && backedFighter ? Math.round(spectatorBout.wager * backedFighter.odds) : 0;

  return (
    <>
      <div style={{ position: 'absolute', top: 52, left: 20, display: 'grid', gap: 6 }}>
        <div className="ps1-box" style={{ padding: '8px 12px', display: 'flex', alignItems: 'center', gap: 10 }}>
          <LimbDoll limbs={a.playerLimbs} size={58} />
          <div style={{ display: 'grid', gap: 5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 11, letterSpacing: '.14em' }}>
              <span style={{ color: spectatorBout ? spectatorBout.red.color : gear.color }}>
                {spectatorBout ? `${spectatorBout.red.name} · RED` : gear.name}
              </span>
              <span style={{ color: '#ffc95c' }}>
                {spectatorBout ? 'EXHIBITION' : selectedCard ? selectedCard.title : `BOUT ${a.bout}/${LADDER.length}`}
              </span>
            </div>
            <Bar v={a.hp} max={a.maxHp} color="#ff4f6d" w={190} />
            <Bar v={a.st} max={a.maxSt} color="#4dffa0" w={155} />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <div
            style={{
              fontSize: 11, letterSpacing: '.12em', padding: '3px 8px',
              border: `1px solid ${a.lockedName ? '#3ff0ff88' : '#c99b4366'}`,
              color: a.lockedName ? '#3ff0ff' : '#cfc6e8aa',
              background: '#0d0919cc',
            }}
          >
            {a.lockedName ? `SHADOW-BOX LOCK · ${a.lockedName} [TAB]` : 'SHADOW-BOX STAGE [TAB TARGET]'}
          </div>
          <div
            style={{
              fontSize: 11, letterSpacing: '.12em', padding: '3px 8px',
              border: `1px solid ${flasks > 0 ? '#4dffa0' : '#4d3f66'}`,
              color: flasks > 0 ? '#4dffa0' : '#8c81a8',
              background: '#0d0919cc',
            }}
          >
            [H] RESTORE ×{flasks}
          </div>
          {dailyBuffs.map((b) => (
            <div
              key={b}
              style={{
                fontSize: 10, padding: '3px 7px', border: '1px solid #ffc95c88',
                color: '#ffc95c', background: '#0d0919cc',
              }}
            >
              {b === 'honey_bread' ? '+25 HP' : b === 'iron_wine' ? '+25% BW' : '+15% DMG'}
            </div>
          ))}
        </div>

        {a.combo >= 2 && (
          <div style={{ fontSize: 18, letterSpacing: '.25em', color: '#ffc95c', textShadow: '2px 2px 0 #05030a, 0 0 12px #ffc95caa' }}>
            {a.combo} HIT
          </div>
        )}
        <BoonList ids={a.boons} />
      </div>

      <div style={{ position: 'absolute', top: 52, left: '50%', transform: 'translateX(-50%)', display: 'grid', gap: 8, justifyItems: 'center' }}>
        {a.enemies.filter((e) => e.hp > 0).map((e) => (
          <div key={e.id} className="ps1-box" style={{ padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ display: 'grid', gap: 4, justifyItems: 'center' }}>
              <div style={{ letterSpacing: '.22em', fontSize: 12, color: '#ff6b6b' }}>{e.name} · {e.styleName}</div>
              <Bar v={e.hp} max={e.max} color="#ff6b6b" w={210} />
            </div>
            <LimbDoll limbs={e.limbs} size={44} />
          </div>
        ))}
      </div>

      <CalloutFlash />
      {spectatorBout && backedFighter && (
        <div
          className="ps1-box"
          style={{
            position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)',
            padding: '4px 14px', fontSize: 11, letterSpacing: '.12em',
            borderColor: '#ffc95c', color: '#e9e6ff', whiteSpace: 'nowrap', display: 'flex', gap: 10,
          }}
        >
          <span style={{ color: '#3ff0ff', fontWeight: 700 }}>LIVE EXHIBITION WAGER</span>
          <span style={{ color: backedFighter.color }}>BACKING: {backedFighter.name}</span>
          <span style={{ color: '#ffc95c' }}>STAKE {spectatorBout.wager}C → PAYOUT {specPayout}C</span>
        </div>
      )}
      {a.phase === 'fight' && !spectatorBout && (
        <div
          className="ps1-box"
          style={{
            position: 'absolute', top: 112, left: '50%', transform: 'translateX(-50%)',
            padding: '4px 14px', fontSize: 11, letterSpacing: '.14em',
            borderColor: a.armed ? '#3ff0ff88' : '#ff4fd8',
            color: '#e9e6ff', whiteSpace: 'nowrap', display: 'flex', gap: 12, alignItems: 'center',
          }}
        >
          <span style={{ color: '#ffc95c', fontWeight: 700 }}>
            STANCE: {a.stance === 'high' ? 'HIGH ▲' : a.stance === 'low' ? 'LOW ▼' : 'MID ●'}
          </span>
          <span style={{ color: a.armed ? '#4dffa0' : '#ff4fd8' }}>
            {a.armed ? 'ARMED · [F] THROW' : 'BARE-HANDED · [F] GRAB'}
          </span>
          <span style={{ color: '#ffd866' }}>
            CROWD FAVOR: {a.crowdFavor}% {a.tauntCd > 0 ? `(${a.tauntCd}s)` : '[T] TAUNT'}
          </span>
        </div>
      )}
      {a.phase === 'fight' && !spectatorBout && a.executeReady && (
        <div
          className="ps1-box limb-crit"
          style={{
            position: 'absolute', bottom: 84, left: '50%', transform: 'translateX(-50%)',
            padding: '7px 18px', borderColor: '#ffc95c',
            background: '#22060ee6', color: '#ffc95c',
            fontSize: 14, fontWeight: 700, letterSpacing: '.2em',
            textShadow: '0 0 10px #ff3b5c',
          }}
        >
          [E] EXECUTE FINISHER!
        </div>
      )}
      {a.phase === 'intro' && (
        <div className="panel" style={{ background: 'transparent' }}>
          <div className="ps1-box" style={{ padding: '16px 36px', borderColor: activeCol.color }}>
            <h1 style={{ color: activeCol.color }}>
              {spectatorBout ? `${spectatorBout.red.name} VS ${spectatorBout.blue.name}` : selectedCard ? selectedCard.title : `BOUT ${a.bout}`}
            </h1>
            <p style={{ marginTop: 6, color: '#e9e6ff' }}>
              {spectatorBout
                ? `EXHIBITION AT ${activeCol.name}`
                : streakCount >= 2
                  ? `STREAK ROUND ${streakCount} · ${curStreakMult}× POT ESCALATION!`
                  : `ENTER ${activeCol.name}`}
            </p>
          </div>
        </div>
      )}
      {a.phase === 'draft' && <Draft />}
      {ended && (
        <div className="panel clickable">
          <div className="ps1-box" style={{ display: 'grid', gap: 12, justifyItems: 'center', minWidth: 380 }}>
            <h1 style={a.phase === 'defeat' ? { color: '#ff4f6d', textShadow: '2px 2px 0 #05030a, 0 0 20px #ff4f6d88' } : undefined}>
              {spectatorBout
                ? (a.phase === 'victory' ? 'EXHIBITION WAGER WON!' : 'EXHIBITION WAGER LOST')
                : a.phase === 'champion' ? 'ROOT ACCESS SECURED' : a.phase === 'victory' ? 'PROCESS RETAINED' : 'DE-REZZED ON THE GRID'}
            </h1>
            {lastResult ? (
              <div style={{ display: 'grid', gap: 6, width: '100%', fontSize: 12, color: '#e9e6ff' }}>
                {spectatorBout && lastResult.cause && (
                  <div style={{ color: '#3ff0ff', fontSize: 12 }}>{lastResult.cause}</div>
                )}
                <div style={{ color: lastResult.denariiDelta >= 0 ? '#ffc95c' : '#ff6b6b' }}>
                  {spectatorBout
                    ? (lastResult.denariiDelta >= 0 ? `NET WINNINGS: +${lastResult.denariiDelta} CYCLES` : `WAGER LOST: ${lastResult.denariiDelta} CYCLES`)
                    : lastResult.denariiDelta >= 0
                      ? `+${lastResult.denariiDelta} CYCLES${lastResult.escrowedInStreak ? ' (IN STREAK POT)' : ' SIPHONED'}`
                      : `${lastResult.denariiDelta} CYCLES (RECOVERY TAX)`}
                </div>
                {(lastResult.shardsDelta ?? 0) > 0 && (
                  <div style={{ color: '#ff8a3d', fontWeight: 700 }}>
                    +{lastResult.shardsDelta} FORGE SHARDS{lastResult.escrowedInStreak ? ' (IN STREAK POT)' : ' SALVAGED'}
                  </div>
                )}
                {lastResult.unlockedCosmeticNote && (
                  <div style={{ color: '#ff4fd8', fontWeight: 700, fontSize: 12, letterSpacing: '.08em' }}>
                    ★ {lastResult.unlockedCosmeticNote}
                  </div>
                )}
                {(streakPotCycles > 0 || streakPotShards > 0) && (
                  <div style={{ padding: '6px 10px', background: '#171026', border: '1px solid #ffd866', color: '#ffd866', fontSize: 11 }}>
                    UNBANKED STREAK POT ({streakCount} ROUNDS): {streakPotCycles}C + {streakPotShards} SHARDS
                  </div>
                )}
                <div style={{ color: '#3ff0ff' }}>+{lastResult.xpEarned} XP COMPILED</div>
                {lastResult.beltEarned && (
                  <div style={{ color: '#ffd866', fontWeight: 700, fontSize: 14, letterSpacing: '.12em' }}>
                    ★ CHAMPION BELT CLAIMED: {lastResult.beltEarned} (+400C & +1 SPEC PT)
                  </div>
                )}
                {lastResult.wagerId && lastResult.wagerId !== 'standard' && (
                  <div style={{ color: lastResult.wagerFulfilled ? '#4dffa0' : '#ff8a3d', fontSize: 11 }}>
                    {lastResult.wagerFulfilled
                      ? `${WAGER_OATHS[lastResult.wagerId].name} FULFILLED (${WAGER_OATHS[lastResult.wagerId].mult}× PURSE)!`
                      : `${WAGER_OATHS[lastResult.wagerId].name} MISSED — BASE PURSE PAID.`}
                  </div>
                )}
                {lastResult.levelsGained > 0 && (
                  <div style={{ color: '#4dffa0', fontWeight: 700, fontSize: 14, letterSpacing: '.12em' }}>
                    BUILD UPGRADED! +{lastResult.levelsGained * 3} SPEC POINTS [PRESS C IN CITY]
                  </div>
                )}
                <div style={{ color: lastResult.fameDelta >= 0 ? '#a78bfa' : '#ff6b6b' }}>
                  SIGNAL {lastResult.fameDelta >= 0 ? `+${lastResult.fameDelta}` : lastResult.fameDelta}
                </div>
                {!lastResult.victory && !spectatorBout && (
                  <p style={{ marginTop: 4 }}>Rebooted inside your Safe Sector Pod. All specs and hard-light gear preserved.</p>
                )}
              </div>
            ) : (
              <p>{a.phase === 'champion' ? `+${a.earned} SIGNAL. Your address remains allocated.` : `Bout ${a.bout} of ${LADDER.length}.`}</p>
            )}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', width: '100%' }}>
              <button className="clickable btn" style={{ borderColor: '#4dffa0', color: '#4dffa0' }} onClick={leave}>
                {streakPotCycles > 0 ? `CASH OUT (+${streakPotCycles}C) & RETURN` : 'RETURN TO CACHE CITY'}
              </button>
              {canStreakPush && (
                <button
                  className="clickable btn"
                  style={{ borderColor: '#ff4fd8', color: '#ff4fd8', fontWeight: 700 }}
                  onClick={handleDoubleDown}
                >
                  DOUBLE DOWN · ROUND {nextStreakRound} ({nextStreakMult}× POT)
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {spectatorBout ? (
        <div className="controls">
          <KeyCap k="SPACE" label="Broadcast Cam" />
          <KeyCap k="F" label="1×/2× Speed" />
          <KeyCap k="T" label="Cheer Fighter" />
          <KeyCap k="P" label="CRT" />
        </div>
      ) : (
        <div className="controls">
          <KeyCap k="A/D" label="Strafe / ×2 Dash" />
          <KeyCap k="W/S" label="Foreground / Depth" />
          <KeyCap k="SPACE" label="Jump / DiveKick" />
          <KeyCap k="LMB/J" label="Light / Thrust" />
          <KeyCap k="RMB/K" label="Heavy / Launch" />
          <KeyCap k="SHIFT/Q" label="Parry / Sidestep" />
          <KeyCap k="F" label="Throw / Grab" />
          <KeyCap k="E" label="Execute" />
          <KeyCap k="T" label="Taunt" />
          <KeyCap k="H" label="Restore" />
          <KeyCap k="TAB" label="Switch Target" />
          <KeyCap k="P" label="CRT" />
        </div>
      )}
    </>
  );
}

type CreatorTab = 'origin' | 'race' | 'face' | 'clothes' | 'preset' | 'tags';
const CREATOR_TABS: { id: CreatorTab; label: string; color: string }[] = [
  { id: 'origin', label: '1. ORIGIN', color: '#ffc95c' },
  { id: 'race', label: '2. FILE TYPE', color: '#ff8a3d' },
  { id: 'face', label: '3. FACE', color: '#ff4fd8' },
  { id: 'clothes', label: '4. CLOTHES', color: '#a78bfa' },
  { id: 'preset', label: '5. BUILD', color: '#4dffa0' },
  { id: 'tags', label: '6. TAGS', color: '#3ff0ff' },
];

function CharacterCreatorIntro() {
  const g = useGame();
  const [tab, setTab] = useState<CreatorTab>('origin');
  const [draft, setDraft] = useState<CharacterDraft>(() => buildInitialDraft(g.playerOriginId));

  const switchTab = (nextTab: CreatorTab) => {
    setTab(nextTab);
    g.setAtelierZoom(nextTab === 'face' ? 'face' : 'full');
    if (nextTab === 'preset') syncPreview(draft, true);
  };

  const syncPreview = (next: CharacterDraft, weaponDrawnOverride?: boolean) => {
    const preset = CLASS_PRESETS.find((p) => p.id === next.presetId) ?? CLASS_PRESETS[0];
    g.previewCharacterDraft({
      playerRace: next.race,
      playerSpecies: next.species,
      demonHorns: next.demonHorns,
      elfOrcMorph: next.elfOrcMorph,
      playerHandle: formatFullFilename(next.handleBase, next.race, next.corruptedShell, next.species),
      corruptedShell: next.corruptedShell,
      playerTags: next.tags,
      playerInstrument: next.instrument,
      skinColor: next.skinColor,
      facePreset: next.facePreset,
      hairKind: next.hairKind,
      hairColor: next.hairColor,
      topStyle: next.topStyle,
      bottomStyle: next.bottomStyle,
      pantsColor: next.pantsColor,
      bootStyle: next.bootStyle,
      bootColor: next.bootColor,
      accessoryStyle: next.accessoryStyle,
      armorDye: next.armorDye,
      trimGlow: next.trimGlow,
      visorColor: next.visorColor,
      helmId: next.helmId,
      weaponId: preset.weaponId,
      offhandId: preset.offhandId,
      style: preset.style,
      weaponDrawn: weaponDrawnOverride ?? (tab === 'preset'),
    });
  };

  useEffect(() => {
    syncPreview(draft);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateDraft = (patch: Partial<CharacterDraft>, weaponDrawnOverride?: boolean) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    syncPreview(next, weaponDrawnOverride);
  };

  const selectSpecies = (speciesId: SpeciesId) => {
    const sp = SPECIES_BY_ID[speciesId];
    updateDraft({
      species: speciesId,
      race: sp.defaultQuarter,
      skinColor: sp.skinSwatches[0].color,
      hairColor: sp.defaultHairColor,
      armorDye: g.ownedDyes.includes(sp.defaultArmorDye) ? sp.defaultArmorDye : draft.armorDye,
      trimGlow: g.ownedTrims.includes(sp.defaultTrimGlow) ? sp.defaultTrimGlow : draft.trimGlow,
    });
  };

  const selectOrigin = (originId: OriginId) => {
    const next = buildInitialDraft(originId);
    setDraft(next);
    syncPreview(next);
  };

  const selectPreset = (presetId: PresetId) => {
    updateDraft({ presetId, allocated: allocFromRecommended(presetId) }, true);
  };

  const randomizeAppearance = () => {
    const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const freeDyes = ARMOR_DYES.filter((d) => g.ownedDyes.includes(d.id) || d.cost === 0);
    const freeTrims = TRIM_GLOWS.filter((t) => g.ownedTrims.includes(t.id) || t.cost === 0);
    const spSwatches = SPECIES_BY_ID[draft.species].skinSwatches;
    updateDraft({
      handleBase: pick(RANDOM_HANDLES),
      skinColor: pick(spSwatches).color,
      facePreset: pick(FACE_PRESETS).id,
      hairKind: pick(HAIR_STYLES).id,
      hairColor: pick(HAIR_SWATCHES),
      topStyle: pick(TOP_STYLES).id,
      bottomStyle: pick(BOTTOM_STYLES).id,
      pantsColor: pick(PANT_SWATCHES),
      bootStyle: pick(BOOT_STYLES).id,
      bootColor: pick(BOOT_SWATCHES),
      accessoryStyle: pick(ACCESSORY_STYLES).id,
      armorDye: pick(freeDyes).id,
      trimGlow: pick(freeTrims).id,
      visorColor: pick(VISOR_SWATCHES).hex,
      helmId: 'none',
      demonHorns: pick(DEMON_HORN_STYLES).id,
      elfOrcMorph: Math.round(Math.random() * 10) / 10,
    });
  };

  const toggleTag = (tid: CharacterTagId) => {
    if (draft.tags.includes(tid)) {
      if (draft.tags.length > 1) updateDraft({ tags: draft.tags.filter((x) => x !== tid) });
      return;
    }
    const nextTags = draft.tags.length >= 2 ? [draft.tags[1], tid] : [...draft.tags, tid];
    updateDraft({ tags: nextTags });
  };

  const bumpStat = (key: keyof typeof draft.allocated, delta: 1 | -1) => {
    const used = allocatedTotal(draft.allocated);
    const cur = draft.allocated[key];
    if (delta > 0 && used >= STARTER_STAT_POINTS) return;
    if (delta < 0 && cur <= 0) return;
    updateDraft({ allocated: { ...draft.allocated, [key]: cur + delta } });
  };

  const fullHandle = formatFullFilename(draft.handleBase, draft.race, draft.corruptedShell, draft.species);
  const originDef = ORIGIN_CHARACTERS.find((o) => o.id === draft.originId) ?? ORIGIN_CHARACTERS[0];
  const speciesDef = SPECIES_BY_ID[draft.species];
  const raceDef = RACES[draft.race];
  const trait = RACIAL_TRAITS[draft.race];
  const remPts = STARTER_STAT_POINTS - allocatedTotal(draft.allocated);
  const curTabIdx = CREATOR_TABS.findIndex((t) => t.id === tab);

  return (
    <>
      {/* Bottom-left live 3D character turntable toolbar */}
      <div
        className="ps1-box clickable"
        style={{
          position: 'absolute', bottom: 20, left: 20, padding: '8px 12px',
          display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', zIndex: 35,
        }}
      >
        <button className="clickable btn" style={{ padding: '5px 10px', fontSize: 10 }} onClick={() => g.rotateAtelier(-0.6)}>◀ ROTATE</button>
        <button className="clickable btn" style={{ padding: '5px 10px', fontSize: 10 }} onClick={() => g.rotateAtelier(0.6)}>ROTATE ▶</button>
        <button
          className="clickable btn"
          style={{
            padding: '5px 10px', fontSize: 10,
            borderColor: g.atelierZoom === 'face' ? '#3ff0ff' : '#4d3f66',
            color: g.atelierZoom === 'face' ? '#3ff0ff' : '#cfc6e8',
          }}
          onClick={() => g.toggleAtelierZoom()}
        >
          ZOOM: {g.atelierZoom === 'face' ? 'FACE' : 'FULL'}
        </button>
        <button
          className="clickable btn"
          style={{ padding: '5px 10px', fontSize: 10, borderColor: g.weaponDrawn ? '#ff8a3d' : '#4dffa0', color: g.weaponDrawn ? '#ff8a3d' : '#4dffa0' }}
          onClick={() => g.previewCharacterDraft({ weaponDrawn: !g.weaponDrawn })}
        >
          {g.weaponDrawn ? 'SHEATHE' : 'DRAW WEAPON'}
        </button>
        <button className="clickable btn" style={{ padding: '5px 10px', fontSize: 10, borderColor: '#ff4fd8', color: '#ff4fd8' }} onClick={randomizeAppearance}>
          RANDOMIZE ALL
        </button>
      </div>

      {/* Right-hand DOS2 5-Tab Character Creator Sheet */}
      <div
        className="ps1-box clickable"
        style={{
          position: 'absolute', top: 44, right: 18, bottom: 20,
          width: 'min(560px, 54vw)', padding: '14px 16px',
          display: 'flex', flexDirection: 'column', gap: 10, zIndex: 35,
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div style={{ borderBottom: '1px solid #c99b4355', paddingBottom: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div>
              <div style={{ fontSize: 9, color: '#ffc95c', letterSpacing: '.18em' }}>DERELICT DRIVE OS // 1999</div>
              <h2 className="ps1-heading" style={{ fontSize: 20, color: '#3ff0ff', letterSpacing: '.16em', margin: 0 }}>
                CHARACTER CREATION
              </h2>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: draft.corruptedShell ? '#4dffa0' : '#ffc95c', letterSpacing: '.08em' }}>
                {fullHandle}
              </div>
              <div style={{ fontSize: 9, color: '#cfc6e8' }}>
                {speciesDef.fileType} FILE · {raceDef.name} · {CLASS_PRESETS.find((p) => p.id === draft.presetId)?.name}
              </div>
            </div>
          </div>
          <div style={{ fontSize: 10, color: '#a99dc4', marginTop: 4 }}>
            An abandoned computer where forgotten files built ROME-CACHE. Choose who you compile as — nobody suspects you are human.
          </div>
        </div>

        {/* 6 Morrowind / DOS2 Tabs */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 4 }}>
          {CREATOR_TABS.map((t) => (
            <button
              key={t.id}
              className="clickable btn"
              style={{
                padding: '7px 3px', fontSize: 9, letterSpacing: '.04em', width: '100%',
                borderColor: tab === t.id ? t.color : '#4d3f66',
                color: tab === t.id ? t.color : '#cfc6e8',
                background: tab === t.id ? '#1c1530' : '#090713',
              }}
              onClick={() => switchTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Scrollable Tab Body */}
        <div style={{ flex: 1, overflowY: 'auto', display: 'grid', gap: 10, alignContent: 'start', paddingRight: 4 }}>
          {tab === 'origin' && (
            <div style={{ display: 'grid', gap: 9 }}>
              <div style={{ fontSize: 10, color: '#ffc95c', letterSpacing: '.12em' }}>
                ORIGIN STORY (CUSTOM OR PRE-WRITTEN FILE)
              </div>
              <div style={{ display: 'grid', gap: 5 }}>
                {ORIGIN_CHARACTERS.map((o) => {
                  const sel = draft.originId === o.id;
                  const rColor = RACES[o.race].primary;
                  return (
                    <button
                      key={o.id}
                      className="clickable btn"
                      style={{
                        width: '100%', textAlign: 'left', padding: '8px 10px',
                        borderColor: sel ? rColor : '#4d3f66',
                        background: sel ? '#18132b' : '#0a0714',
                        display: 'grid', gap: 2,
                      }}
                      onClick={() => selectOrigin(o.id)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: sel ? rColor : '#e9e6ff' }}>
                          {sel ? '▶ ' : ''}{o.name}
                        </span>
                        <span style={{ fontSize: 9, color: '#cfc6e8' }}>{o.tags.map((x) => x.toUpperCase()).join(' · ')}</span>
                      </div>
                      <div style={{ fontSize: 10, color: '#a99dc4' }}>{o.title}</div>
                    </button>
                  );
                })}
              </div>

              <div style={{ padding: '9px 11px', background: '#07050e', border: `1px solid ${raceDef.primary}66`, fontSize: 10, color: '#e9e6ff', lineHeight: 1.45 }}>
                {originDef.backstory}
              </div>

              <button
                className="clickable btn"
                style={{
                  width: '100%', textAlign: 'left', padding: '8px 10px',
                  borderColor: draft.corruptedShell ? '#4dffa0' : '#4d3f66',
                  background: draft.corruptedShell ? '#0e241b' : '#0a0714',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                }}
                onClick={() => updateDraft({ corruptedShell: !draft.corruptedShell })}
              >
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: draft.corruptedShell ? '#4dffa0' : '#cfc6e8' }}>
                    {draft.corruptedShell ? '☑ ' : '☐ '}CORRUPTED SHELL (.COR UNDEAD MODIFIER)
                  </div>
                  <div style={{ fontSize: 9, color: '#a99dc4' }}>
                    Phosphor-green damaged sector skin when unmasked. Keep a helm on in polite company or embrace the glitch!
                  </div>
                </div>
                <span style={{ fontSize: 10, color: draft.corruptedShell ? '#4dffa0' : '#8e84a8' }}>
                  {draft.corruptedShell ? 'ACTIVE' : 'OFF'}
                </span>
              </button>
            </div>
          )}

          {tab === 'race' && (
            <div style={{ display: 'grid', gap: 9 }}>
              <div style={{ fontSize: 10, color: '#ff8a3d', letterSpacing: '.12em' }}>
                CHOOSE YOUR FILE TYPE (7 DISTINCT PS1 CHASSIS)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                {SPECIES_LIST.map((sp) => {
                  const sel = draft.species === sp.id;
                  return (
                    <button
                      key={sp.id}
                      className="clickable btn"
                      style={{
                        textAlign: 'left', padding: '7px 9px',
                        borderColor: sel ? sp.accent : '#4d3f66',
                        background: sel ? '#18132b' : '#0a0714',
                        display: 'grid', gap: 2,
                      }}
                      onClick={() => selectSpecies(sp.id)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: sel ? sp.accent : '#e9e6ff' }}>
                          {sel ? '▶ ' : ''}{sp.fileType}
                        </span>
                        <span style={{ fontSize: 8.5, color: sp.accent }}>
                          {sp.scale.y < 0.9 ? 'COMPACT' : sp.scale.y > 1.2 ? 'COLOSSAL' : sp.id === 'elf' ? 'MORPHABLE' : 'STANDARD'}
                        </span>
                      </div>
                      <div style={{ fontSize: 9, color: '#cfc6e8', lineHeight: 1.3 }}>{sp.tagline}</div>
                    </button>
                  );
                })}
              </div>

              {/* Selected File Type Spotlight Card */}
              <div style={{ padding: '8px 10px', background: '#07050e', border: `1px solid ${speciesDef.accent}88`, display: 'grid', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: speciesDef.accent }}>
                    {speciesDef.fileType} ARCHITECTURE
                  </span>
                  <span style={{ fontSize: 9, color: '#4dffa0', textAlign: 'right' }}>
                    {speciesDef.visualTraits.join(' · ')}
                  </span>
                </div>
                <div style={{ fontSize: 9.5, color: '#e9e6ff', lineHeight: 1.4 }}>{speciesDef.lore}</div>
              </div>

              {/* .DLL: 4 Selectable Horn Arrays */}
              {draft.species === 'demon' && (
                <div style={{ padding: '8px 10px', background: '#160b1d', border: '1px solid #ff48b0', display: 'grid', gap: 6 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#ff48b0', letterSpacing: '.1em' }}>
                    .DLL HORN ARRAY (4 SILHOUETTES)
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                    {DEMON_HORN_STYLES.map((hs) => {
                      const sel = draft.demonHorns === hs.id;
                      return (
                        <button
                          key={hs.id}
                          className="clickable btn"
                          style={{
                            textAlign: 'left', padding: '5px 8px', fontSize: 9.5,
                            borderColor: sel ? '#ff48b0' : '#4d3f66',
                            background: sel ? '#2a1235' : '#0b0714',
                            color: sel ? '#ff85e2' : '#cfc6e8',
                          }}
                          onClick={() => updateDraft({ demonHorns: hs.id as DemonHornStyle })}
                        >
                          <div style={{ fontWeight: 700 }}>{sel ? '▶ ' : ''}{hs.label}</div>
                          <div style={{ fontSize: 8.5, color: '#a99dc4' }}>{hs.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* .PNG: Continuous Slim <-> Heavy Build Morph Slider + Presets */}
              {draft.species === 'elf' && (
                <div style={{ padding: '8px 10px', background: '#0b1810', border: '1px solid #8cf05a', display: 'grid', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 10, fontWeight: 700, color: '#8cf05a', letterSpacing: '.1em' }}>
                      .PNG BUILD MORPH (SLIM ↔ HEAVY)
                    </span>
                    <span style={{ fontSize: 10, fontWeight: 700, color: '#ffc95c' }}>
                      {Math.round(draft.elfOrcMorph * 100)}% {draft.elfOrcMorph >= 0.7 ? 'HEAVY' : draft.elfOrcMorph <= 0.3 ? 'SLIM' : 'BALANCED'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(draft.elfOrcMorph * 100)}
                    onChange={(e) => {
                      const m = Number(e.target.value) / 100;
                      const sp = SPECIES_BY_ID.elf.skinSwatches;
                      const skin = m >= 0.68 ? sp[3].color : m >= 0.35 ? sp[2].color : sp[0].color;
                      updateDraft({ elfOrcMorph: m, skinColor: skin });
                    }}
                    style={{ width: '100%', accentColor: '#8cf05a', cursor: 'pointer' }}
                  />
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
                    {[
                      { label: 'SLIM (0%)', m: 0, skin: SPECIES_BY_ID.elf.skinSwatches[0].color },
                      { label: 'MID (50%)', m: 0.5, skin: SPECIES_BY_ID.elf.skinSwatches[2].color },
                      { label: 'HEAVY (100%)', m: 1.0, skin: SPECIES_BY_ID.elf.skinSwatches[3].color },
                    ].map((pr) => (
                      <button
                        key={pr.label}
                        className="clickable btn"
                        style={{
                          padding: '4px 6px', fontSize: 9,
                          borderColor: Math.abs(draft.elfOrcMorph - pr.m) < 0.12 ? '#8cf05a' : '#4d3f66',
                          color: Math.abs(draft.elfOrcMorph - pr.m) < 0.12 ? '#8cf05a' : '#cfc6e8',
                        }}
                        onClick={() => updateDraft({ elfOrcMorph: pr.m, skinColor: pr.skin })}
                      >
                        {pr.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Home Cache City District + Racial Trait */}
              <div style={{ fontSize: 10, color: '#3ff0ff', letterSpacing: '.1em', marginTop: 2 }}>
                HOME DISTRICT (+1 PASSIVE ATTRIBUTE &amp; FACTION TRIM)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                {RACE_LIST.map((r) => {
                  const rt = RACIAL_TRAITS[r.id];
                  const sel = draft.race === r.id;
                  return (
                    <button
                      key={r.id}
                      className="clickable btn"
                      style={{
                        textAlign: 'left', padding: '6px 8px',
                        borderColor: sel ? r.primary : '#4d3f66',
                        background: sel ? '#18132b' : '#0a0714',
                        display: 'grid', gap: 1,
                      }}
                      onClick={() => updateDraft({ race: r.id })}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 10, fontWeight: 700, color: sel ? r.primary : '#e9e6ff' }}>
                          {sel ? '▶ ' : ''}{r.name}
                        </span>
                        <span style={{ fontSize: 9, fontWeight: 700, color: '#4dffa0' }}>+1 {rt.statKey.toUpperCase()}</span>
                      </div>
                      <div style={{ fontSize: 8.5, color: '#a99dc4' }}>{rt.traitName} · {r.archetype}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'face' && (
            <div style={{ display: 'grid', gap: 9 }}>
              <div>
                <div style={{ fontSize: 10, color: '#3ff0ff', letterSpacing: '.1em', marginBottom: 4 }}>FILENAME HANDLE</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    type="text"
                    value={draft.handleBase}
                    maxLength={16}
                    onChange={(e) => updateDraft({ handleBase: e.target.value })}
                    style={{
                      flex: 1, padding: '6px 9px', background: '#07050e', color: '#e9e6ff',
                      border: '1px solid #3ff0ff', fontFamily: 'inherit', fontSize: 12,
                    }}
                    placeholder="ENTER HANDLE"
                  />
                  <button
                    className="clickable btn"
                    style={{ padding: '6px 10px', fontSize: 10 }}
                    onClick={() => updateDraft({ handleBase: RANDOM_HANDLES[Math.floor(Math.random() * RANDOM_HANDLES.length)] })}
                  >
                    DICE
                  </button>
                </div>
              </div>

              <div>
                <div style={{ fontSize: 9.5, color: '#ff4fd8', letterSpacing: '.08em', marginBottom: 4 }}>
                  PS1 FACE PRESET (PAINTED 1998 FEATURES)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
                  {FACE_PRESETS.map((fp) => {
                    const sel = draft.facePreset === fp.id;
                    return (
                      <button
                        key={fp.id}
                        title={fp.note}
                        className="clickable btn"
                        style={{
                          padding: '6px 7px', fontSize: 9, textAlign: 'left',
                          borderColor: sel ? '#ff4fd8' : '#4d3f66',
                          background: sel ? '#261233' : '#0a0714',
                          color: sel ? '#ff85e2' : '#cfc6e8',
                        }}
                        onClick={() => updateDraft({ facePreset: fp.id, helmId: 'none' })}
                      >
                        <div style={{ fontWeight: 700 }}>{sel ? '▶ ' : ''}{fp.label}</div>
                        <div style={{ fontSize: 8, color: '#a99dc4' }}>{fp.note}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 9.5, color: '#ffc95c', marginBottom: 4 }}>HAIRSTYLE (8 SCULPTED PS1 SILHOUETTES)</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                  {HAIR_STYLES.map((hs) => (
                    <button
                      key={hs.id}
                      className="clickable btn"
                      style={{
                        padding: '5px 6px', fontSize: 9,
                        borderColor: draft.hairKind === hs.id ? '#ffc95c' : '#4d3f66',
                        background: draft.hairKind === hs.id ? '#241b0c' : '#0a0714',
                        color: draft.hairKind === hs.id ? '#ffc95c' : '#cfc6e8',
                      }}
                      onClick={() => updateDraft({ hairKind: hs.id, helmId: 'none' })}
                    >
                      {hs.label}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <div style={{ fontSize: 9.5, color: '#ffc95c', marginBottom: 4 }}>
                    SURFACE / SKIN TONE ({speciesDef.fileType})
                  </div>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {speciesDef.skinSwatches.map((sw) => (
                      <button
                        key={sw.color}
                        title={sw.name}
                        className="clickable btn"
                        style={{ width: 26, height: 22, padding: 0, background: sw.color, borderColor: draft.skinColor === sw.color ? '#ffffff' : '#4d3f66', borderWidth: draft.skinColor === sw.color ? 2 : 1 }}
                        onClick={() => updateDraft({ skinColor: sw.color })}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 9.5, color: '#ffc95c', marginBottom: 4 }}>HAIR COLOR</div>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {HAIR_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        className="clickable btn"
                        style={{ width: 26, height: 22, padding: 0, background: hex, borderColor: draft.hairColor === hex ? '#ffffff' : '#4d3f66', borderWidth: draft.hairColor === hex ? 2 : 1 }}
                        onClick={() => updateDraft({ hairColor: hex })}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {draft.species === 'demon' && (
                <div>
                  <div style={{ fontSize: 9.5, color: '#ff48b0', marginBottom: 4 }}>.DLL HORN ARRAY</div>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {DEMON_HORN_STYLES.map((hs) => (
                      <button
                        key={hs.id}
                        className="clickable btn"
                        style={{
                          padding: '4px 8px', fontSize: 9,
                          borderColor: draft.demonHorns === hs.id ? '#ff48b0' : '#4d3f66',
                          color: draft.demonHorns === hs.id ? '#ff85e2' : '#cfc6e8',
                        }}
                        onClick={() => updateDraft({ demonHorns: hs.id as DemonHornStyle })}
                      >
                        {hs.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {draft.species === 'elf' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9.5, color: '#8cf05a', marginBottom: 3 }}>
                    <span>.PNG SLIM ↔ HEAVY BUILD &amp; TUSKS</span>
                    <span>{Math.round(draft.elfOrcMorph * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(draft.elfOrcMorph * 100)}
                    onChange={(e) => {
                      const m = Number(e.target.value) / 100;
                      const sp = SPECIES_BY_ID.elf.skinSwatches;
                      const skin = m >= 0.68 ? sp[3].color : m >= 0.35 ? sp[2].color : sp[0].color;
                      updateDraft({ elfOrcMorph: m, skinColor: skin });
                    }}
                    style={{ width: '100%', accentColor: '#8cf05a', cursor: 'pointer' }}
                  />
                </div>
              )}
            </div>
          )}

          {tab === 'clothes' && (
            <div style={{ display: 'grid', gap: 9 }}>
              {/* Top Garment + Dye */}
              <div style={{ padding: '7px 9px', background: '#07050e', border: '1px solid #3d335c', display: 'grid', gap: 6 }}>
                <div style={{ fontSize: 9.5, color: '#a78bfa', fontWeight: 700, letterSpacing: '.08em' }}>TOP LAYER &amp; DYE</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
                  {TOP_STYLES.map((tp) => (
                    <button
                      key={tp.id}
                      title={tp.desc}
                      className="clickable btn"
                      style={{
                        padding: '5px 6px', fontSize: 9,
                        borderColor: draft.topStyle === tp.id ? '#a78bfa' : '#4d3f66',
                        color: draft.topStyle === tp.id ? '#d8c8ff' : '#cfc6e8',
                        background: draft.topStyle === tp.id ? '#1f1638' : '#0a0714',
                      }}
                      onClick={() => updateDraft({ topStyle: tp.id })}
                    >
                      {tp.label}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {ARMOR_DYES.filter((d) => g.ownedDyes.includes(d.id) || d.cost === 0).map((d) => (
                    <button
                      key={d.id}
                      className="clickable btn"
                      style={{
                        padding: '3px 6px', fontSize: 8.5, display: 'flex', alignItems: 'center', gap: 4,
                        borderColor: draft.armorDye === d.id ? d.hex : '#4d3f66',
                        color: draft.armorDye === d.id ? d.hex : '#cfc6e8',
                      }}
                      onClick={() => updateDraft({ armorDye: d.id })}
                    >
                      <span style={{ width: 8, height: 8, background: d.hex, display: 'inline-block' }} />
                      {d.name.split(' ')[1] ?? d.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bottoms + Color */}
              <div style={{ padding: '7px 9px', background: '#07050e', border: '1px solid #3d335c', display: 'grid', gap: 6 }}>
                <div style={{ fontSize: 9.5, color: '#4dffa0', fontWeight: 700, letterSpacing: '.08em' }}>BOTTOMS &amp; COLOR</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {BOTTOM_STYLES.map((bt) => (
                    <button
                      key={bt.id}
                      title={bt.desc}
                      className="clickable btn"
                      style={{
                        padding: '5px 7px', fontSize: 9,
                        borderColor: draft.bottomStyle === bt.id ? '#4dffa0' : '#4d3f66',
                        color: draft.bottomStyle === bt.id ? '#4dffa0' : '#cfc6e8',
                      }}
                      onClick={() => updateDraft({ bottomStyle: bt.id })}
                    >
                      {bt.label}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                  {PANT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      className="clickable btn"
                      style={{ width: 24, height: 20, padding: 0, background: hex, borderColor: draft.pantsColor === hex ? '#ffffff' : '#4d3f66', borderWidth: draft.pantsColor === hex ? 2 : 1 }}
                      onClick={() => updateDraft({ pantsColor: hex })}
                    />
                  ))}
                </div>
              </div>

              {/* Footwear + Color */}
              <div style={{ padding: '7px 9px', background: '#07050e', border: '1px solid #3d335c', display: 'grid', gap: 6 }}>
                <div style={{ fontSize: 9.5, color: '#ffc95c', fontWeight: 700, letterSpacing: '.08em' }}>FOOTWEAR &amp; COLOR</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                  {BOOT_STYLES.map((ft) => (
                    <button
                      key={ft.id}
                      title={ft.desc}
                      className="clickable btn"
                      style={{
                        padding: '5px 7px', fontSize: 9,
                        borderColor: draft.bootStyle === ft.id ? '#ffc95c' : '#4d3f66',
                        color: draft.bootStyle === ft.id ? '#ffc95c' : '#cfc6e8',
                      }}
                      onClick={() => updateDraft({ bootStyle: ft.id })}
                    >
                      {ft.label}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                  {BOOT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      className="clickable btn"
                      style={{ width: 24, height: 20, padding: 0, background: hex, borderColor: draft.bootColor === hex ? '#ffffff' : '#4d3f66', borderWidth: draft.bootColor === hex ? 2 : 1 }}
                      onClick={() => updateDraft({ bootColor: hex })}
                    />
                  ))}
                </div>
              </div>

              {/* Accessories + Headgear + Trim + Instrument */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <div style={{ fontSize: 9.5, color: '#3ff0ff', marginBottom: 4 }}>BACK / NECK ACCESSORY</div>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {ACCESSORY_STYLES.map((ac) => (
                      <button
                        key={ac.id}
                        className="clickable btn"
                        style={{
                          padding: '4px 7px', fontSize: 9,
                          borderColor: draft.accessoryStyle === ac.id ? '#3ff0ff' : '#4d3f66',
                          color: draft.accessoryStyle === ac.id ? '#3ff0ff' : '#cfc6e8',
                        }}
                        onClick={() => updateDraft({ accessoryStyle: ac.id })}
                      >
                        {ac.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 9.5, color: '#ff4fd8', marginBottom: 4 }}>HEADGEAR / MASK</div>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {STARTER_HELMS.map((hm) => (
                      <button
                        key={hm.id}
                        className="clickable btn"
                        style={{
                          padding: '4px 7px', fontSize: 9,
                          borderColor: draft.helmId === hm.id ? '#3ff0ff' : '#4d3f66',
                          color: draft.helmId === hm.id ? '#3ff0ff' : '#cfc6e8',
                        }}
                        onClick={() => updateDraft({ helmId: hm.id })}
                      >
                        {hm.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div style={{ fontSize: 9.5, color: '#4dffa0', marginBottom: 4 }}>TRIM &amp; VISOR GLOW</div>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {TRIM_GLOWS.filter((t) => g.ownedTrims.includes(t.id) || t.cost === 0).map((t) => (
                    <button
                      key={t.id}
                      className="clickable btn"
                      style={{
                        padding: '3px 6px', fontSize: 9,
                        borderColor: draft.trimGlow === t.id ? t.hex : '#4d3f66',
                        color: draft.trimGlow === t.id ? t.hex : '#cfc6e8',
                      }}
                      onClick={() => updateDraft({ trimGlow: t.id, visorColor: t.hex })}
                    >
                      {t.name.split(' ')[1] ?? t.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Musical Theme Instrument */}
              <div>
                <div style={{ fontSize: 9.5, color: '#3ff0ff', letterSpacing: '.1em', marginBottom: 4 }}>THEME INSTRUMENT (CLICK TO AUDITION)</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                  {SYNTH_INSTRUMENTS.map((ins) => {
                    const sel = draft.instrument === ins.id;
                    return (
                      <button
                        key={ins.id}
                        className="clickable btn"
                        style={{
                          padding: '5px 8px', textAlign: 'left', fontSize: 9.5,
                          borderColor: sel ? '#3ff0ff' : '#4d3f66',
                          color: sel ? '#3ff0ff' : '#e9e6ff',
                          background: sel ? '#122238' : '#0a0714',
                        }}
                        onClick={() => {
                          sfx.instrumentPreview(ins.id);
                          updateDraft({ instrument: ins.id });
                        }}
                      >
                        <div style={{ fontWeight: 700 }}>{sel ? '♪ ' : ''}{ins.label}</div>
                        <div style={{ fontSize: 8.5, color: '#a99dc4' }}>{ins.note}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'preset' && (
            <div style={{ display: 'grid', gap: 9 }}>
              <div style={{ fontSize: 10, color: '#4dffa0', letterSpacing: '.12em' }}>
                FIGHTING PRESET (STARTER WEAPON + MOVESET — CLASSLESS SYSTEM)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                {CLASS_PRESETS.map((pr) => {
                  const sel = draft.presetId === pr.id;
                  return (
                    <button
                      key={pr.id}
                      className="clickable btn"
                      style={{
                        textAlign: 'left', padding: '7px 9px',
                        borderColor: sel ? '#4dffa0' : '#4d3f66',
                        background: sel ? '#11241c' : '#0a0714',
                        display: 'grid', gap: 2,
                      }}
                      onClick={() => selectPreset(pr.id)}
                    >
                      <div style={{ fontSize: 11, fontWeight: 700, color: sel ? '#4dffa0' : '#e9e6ff' }}>
                        {sel ? '▶ ' : ''}{pr.name}
                      </div>
                      <div style={{ fontSize: 9, color: '#a99dc4', lineHeight: 1.35 }}>{pr.desc}</div>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 }}>
                <span style={{ fontSize: 10, color: '#ffc95c', letterSpacing: '.1em' }}>
                  ATTRIBUTES (BASE 1 + {trait.statKey.toUpperCase()} +1 RACIAL)
                </span>
                <span style={{ fontSize: 10, fontWeight: 700, color: remPts > 0 ? '#4dffa0' : '#a99dc4' }}>
                  {remPts} PTS LEFT
                </span>
              </div>

              <div style={{ display: 'grid', gap: 5 }}>
                {STAT_KEYS.map((k) => {
                  const info = STAT_INFO[k];
                  const racial = trait.statKey === k ? 1 : 0;
                  const added = draft.allocated[k];
                  const totalVal = 1 + racial + added;
                  return (
                    <div
                      key={k}
                      style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8,
                        padding: '5px 8px', background: '#07050e', border: `1px solid ${racial ? info.color : '#2f2745'}`,
                      }}
                    >
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 10, color: info.color, fontWeight: 700 }}>
                          {info.short} · {info.label} {racial > 0 ? '(+1 RACE)' : ''}
                        </div>
                        <div style={{ fontSize: 8.5, color: '#a99dc4' }}>{info.desc}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <button
                          className="clickable btn"
                          style={{ width: 22, height: 22, padding: 0, fontSize: 12, opacity: added > 0 ? 1 : 0.35 }}
                          onClick={() => bumpStat(k, -1)}
                        >
                          -
                        </button>
                        <span style={{ width: 22, textAlign: 'center', fontSize: 13, fontWeight: 700, color: '#e9e6ff' }}>{totalVal}</span>
                        <button
                          className="clickable btn"
                          style={{ width: 22, height: 22, padding: 0, fontSize: 12, borderColor: info.color, color: info.color, opacity: remPts > 0 ? 1 : 0.35 }}
                          onClick={() => bumpStat(k, 1)}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'tags' && (
            <div style={{ display: 'grid', gap: 9 }}>
              <div style={{ fontSize: 10, color: '#3ff0ff', letterSpacing: '.12em' }}>
                CHOOSE 2 BACKGROUND TAGS ({draft.tags.length}/2) — UNLOCKS UNIQUE NPC DIALOGUE &amp; PERKS
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                {CHARACTER_TAGS.map((tg) => {
                  const sel = draft.tags.includes(tg.id);
                  return (
                    <button
                      key={tg.id}
                      className="clickable btn"
                      style={{
                        textAlign: 'left', padding: '8px 9px',
                        borderColor: sel ? tg.color : '#4d3f66',
                        background: sel ? '#18142b' : '#0a0714',
                        display: 'grid', gap: 2,
                      }}
                      onClick={() => toggleTag(tg.id)}
                    >
                      <div style={{ fontSize: 11, fontWeight: 700, color: sel ? tg.color : '#e9e6ff' }}>
                        {sel ? '★ ' : ''}{tg.label}
                      </div>
                      <div style={{ fontSize: 9, color: '#cfc6e8', lineHeight: 1.35 }}>{tg.perk}</div>
                    </button>
                  );
                })}
              </div>

              <div style={{ padding: '8px 10px', background: '#07050e', border: '1px solid #3ff0ff55', display: 'grid', gap: 4, fontSize: 10 }}>
                <div style={{ color: '#ffc95c', fontWeight: 700, letterSpacing: '.1em' }}>READY FOR ROME-CACHE · QUICK CONTROLS</div>
                <div style={{ color: '#cfc6e8' }}>
                  <b>[WASD]</b> Run · <b>[V]</b> Summon Light-Cycle · <b>[T]</b> Greet NPCs (Use your Tags!) · <b>[C]</b> Atelier · <b>[ENTER]</b> Colosseum
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div style={{ borderTop: '1px solid #c99b4355', paddingTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              className="clickable btn"
              style={{ padding: '7px 12px', fontSize: 10, opacity: curTabIdx > 0 ? 1 : 0.4 }}
              disabled={curTabIdx <= 0}
              onClick={() => switchTab(CREATOR_TABS[Math.max(0, curTabIdx - 1)].id)}
            >
              ◀ BACK
            </button>
            <button
              className="clickable btn"
              style={{ padding: '7px 12px', fontSize: 10, opacity: curTabIdx < CREATOR_TABS.length - 1 ? 1 : 0.4 }}
              disabled={curTabIdx >= CREATOR_TABS.length - 1}
              onClick={() => switchTab(CREATOR_TABS[Math.min(CREATOR_TABS.length - 1, curTabIdx + 1)].id)}
            >
              NEXT ▶
            </button>
          </div>
          <button
            className="clickable btn"
            style={{
              padding: '9px 16px', fontSize: 11, fontWeight: 700, letterSpacing: '.1em',
              borderColor: '#4dffa0', color: '#07140d', background: '#4dffa0',
            }}
            onClick={() => {
              sfx.restoreWave();
              g.completeCharacterCreation(draft);
            }}
          >
            VENTURE FORTH ▶
          </button>
        </div>
      </div>
    </>
  );
}

export function HUD() {
  const near = useGame((s) => s.near);
  const nearEchoId = useGame((s) => s.nearEchoId);
  const nearBossId = useGame((s) => s.nearBossId);
  const activeEchoId = useGame((s) => s.activeEchoId);
  const nearColosseumId = useGame((s) => s.nearColosseumId);
  const nearSpecialShrine = useGame((s) => s.nearSpecialShrine);
  const activeStoryId = useGame((s) => s.activeStoryId);
  const activeSpecialModal = useGame((s) => s.activeSpecialModal);
  const panel = useGame((s) => s.panel);
  const atlasOpen = useGame((s) => s.atlasOpen);
  const scene = useGame((s) => s.scene);
  const currentRegionName = useGame((s) => s.currentRegionName);
  const arrestPrompt = useGame((s) => s.arrestPrompt);
  const inJail = useGame((s) => s.inJail);
  const onCycle = useGame((s) => s.onCycle);
  const weaponDrawn = useGame((s) => s.weaponDrawn);
  const nearNpc = useGame((s) => s.nearNpc);
  const introCompleted = useGame((s) => s.introCompleted);
  const station = near && near !== 'board' ? STATIONS.find((s) => s.id === near) : null;
  const nearEcho = nearEchoId ? MEMORY_ECHOES.find((e) => e.id === nearEchoId) : null;
  const nearBoss = nearBossId ? DERELICT_BOSSES.find((b) => b.id === nearBossId) : null;
  const nearCol = nearColosseumId ? COLOSSEUMS.find((c) => c.id === nearColosseumId) : null;
  const modalOpen = Boolean(panel || atlasOpen || activeEchoId || activeStoryId || activeSpecialModal || arrestPrompt || inJail);

  const hint = nearEcho
    ? { color: nearEcho.color, text: `[ENTER] DECRYPT MEMORY ECHO · ${nearEcho.title}` }
    : nearBoss
      ? { color: nearBoss.color, text: `[ENTER] CHALLENGE WILD BOSS · ${nearBoss.name}` }
      : nearSpecialShrine
        ? { color: '#ffd866', text: `[ENTER] ${nearSpecialShrine === 'v01' ? 'WIREFRAME ANOMALY' : 'RESTORE TERMINAL'}` }
        : nearCol
          ? { color: nearCol.color, text: `[ENTER] ENTER ${nearCol.name}` }
          : station
            ? { color: station.color, text: `[ENTER] ${station.verb}` }
            : null;

  const activeColosseumId = useGame((s) => s.activeColosseumId);
  const activeCol = COLOSSEUMS.find((c) => c.id === activeColosseumId) ?? COLOSSEUMS[0];
  const showIntro = !introCompleted && scene === 'ludus';
  return (
    <div className="hud">
      <div className="title">BONEYARD · {scene === 'ludus' ? currentRegionName : activeCol.name}</div>
      <TopRightControls />
      {!showIntro && <TownStatusStrip />}
      {!showIntro && <StreetOverlays />}
      {!showIntro && hint && !modalOpen && (
        <div className="hint" style={{ borderColor: hint.color, color: hint.color }}>{hint.text}</div>
      )}
      {scene === 'ludus' && !showIntro && (
        <div className="controls">
          {onCycle ? (
            <>
              <KeyCap k="WASD" label="Steer" />
              <KeyCap k="SPACE" label="Drift/Boost" />
              <KeyCap k="LMB" label="Dismount Cleave" />
              <KeyCap k="V" label="Dismount" />
              <KeyCap k="M" label="Atlas" />
            </>
          ) : weaponDrawn ? (
            <>
              <KeyCap k="LMB/RMB" label="Strike" />
              <KeyCap k="SHIFT" label="Parry" />
              <KeyCap k="TAB" label="Lock" />
              <KeyCap k="E" label="Execute" />
              <KeyCap k="X" label="Sheathe" />
            </>
          ) : nearNpc ? (
            <>
              <KeyCap k="T" label="Greet" />
              <KeyCap k="G" label="Provoke" />
              <KeyCap k="X" label="Draw Blade" />
              <KeyCap k="C" label="Atelier" />
            </>
          ) : (
            <>
              <KeyCap k="WASD" label="Move" />
              <KeyCap k="V" label="Cycle" />
              <KeyCap k="C" label="Gear & Atelier" />
              <KeyCap k="M" label="Atlas" />
              <KeyCap k="X" label="Blade" />
              {hint && <KeyCap k="ENTER" label="Interact" />}
            </>
          )}
        </div>
      )}
      {showIntro && <CharacterCreatorIntro />}
      <StationPanel />
      <WorldAtlasPanel />
      <MemoryEchoModal />
      <StoryAndProtocolModal />
      <ArenaHud />
    </div>
  );
}
