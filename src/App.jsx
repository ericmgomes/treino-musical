import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Play, Square, SkipBack, SkipForward, ExternalLink, TimerReset } from 'lucide-react'

const CONFIG = {
  intervalOptions: [1000, 5000, 10000, 30000, 60000, 150000, 300000, 600000, 900000],
  rows: 21,
  cols: 12,
  intervalMs: 60000,
  regionMin: 1,
  regionMax: 5,
  noteHeaders: ['C', 'G', 'D', 'A', 'E', 'B', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F'],
  rowGroups: [
    { id: '3', group: 'tríades (3 notas)', items: ['M', 'm', '°', 'aug'] },
    { id: '4', group: 'tétrades (4 notas)', items: ['M7', 'm7', 'm7b5'] },
    { id: '5', group: 'pentas (5 notas)', items: ['penta m', 'penta M'] },
    { id: '6', group: 'hexa (6 notas)', items: ['whole ton'] },
    { id: '7', group: '7 notas', items: ['lídio', 'jônio', 'mixolídio', 'dórico', 'eólio', 'frígio', 'lócrio', 'm harm', 'm melod', 'dom dim'] },
    { id: '12', group: '12 notas', items: ['cromática'] }
  ],
  noteVideos: {
    C: { seconds: 0 },
    G: { seconds: 80 },
    D: { seconds: 160 },
    A: { seconds: 240 },
    E: { seconds: 320 },
    B: { seconds: 400 },
    Gb: { seconds: 480 },
    Db: { seconds: 560 },
    Ab: { seconds: 640 },
    Eb: { seconds: 720 },
    Bb: { seconds: 800 },
    F: { seconds: 880 }
  },
  youtubeBaseUrl: 'https://www.youtube.com/watch?v=4y8xv8-wjpY'
}

function getRandomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function createRandomState(allowedRows = [], allowedCols = [], allowedRegions = []) {
  const rowPool = allowedRows.length ? allowedRows : Array.from({ length: CONFIG.rows }, (_, index) => index)
  const colPool = allowedCols.length ? allowedCols : Array.from({ length: CONFIG.cols }, (_, index) => index)
  const regionPool = allowedRegions.length ? allowedRegions : Array.from({ length: CONFIG.regionMax }, (_, index) => index + 1)

  return {
    row: rowPool[getRandomInt(0, rowPool.length - 1)],
    col: colPool[getRandomInt(0, colPool.length - 1)],
    region: regionPool[getRandomInt(0, regionPool.length - 1)]
  }
}

function buildYoutubeLink(seconds) {
  return `${CONFIG.youtubeBaseUrl}&t=${seconds}s`
}

export default function SorteioDroneGrid() {
  const timerRef = useRef(null)
  const historyRef = useRef([])
  const historyIndexRef = useRef(-1)

  const [intervalMs, setIntervalMs] = useState(CONFIG.intervalMs)
  const [isRunning, setIsRunning] = useState(false)
  const [selectedFamilies, setSelectedFamilies] = useState([])
  const [selectedLabels, setSelectedLabels] = useState([])
  const [selectedRegions, setSelectedRegions] = useState([])
  const [selectedNotes, setSelectedNotes] = useState([])
  const [state, setState] = useState(() => createRandomState())

  const rowMeta = useMemo(() => {
    const output = []

    CONFIG.rowGroups.forEach((group) => {
      group.items.forEach((item, index) => {
        output.push({
          id: `${group.id}-${item}`,
          familyId: group.id,
          group: group.group,
          label: item,
          showGroup: index === 0,
          span: group.items.length
        })
      })
    })

    return output
  }, [])

  const familyOptions = useMemo(() => {
    return CONFIG.rowGroups.map((group) => ({
      id: group.id,
      label: group.group
    }))
  }, [])

  const allowedRows = useMemo(() => {
    const familyFilteredRows = selectedFamilies.length
      ? rowMeta
          .map((item, index) => ({ ...item, index }))
          .filter((item) => selectedFamilies.includes(item.familyId))
          .map((item) => item.index)
      : rowMeta.map((_, index) => index)

    const labelFilteredRows = selectedLabels.length
      ? rowMeta
          .map((item, index) => ({ ...item, index }))
          .filter((item) => selectedLabels.includes(item.label))
          .map((item) => item.index)
      : rowMeta.map((_, index) => index)

    return familyFilteredRows.filter((rowIndex) => labelFilteredRows.includes(rowIndex))
  }, [rowMeta, selectedFamilies, selectedLabels])

  const allowedRegions = useMemo(() => {
    return selectedRegions.length
      ? selectedRegions
      : Array.from({ length: CONFIG.regionMax }, (_, index) => index + 1)
  }, [selectedRegions])

  const allowedCols = useMemo(() => {
    return selectedNotes.length
      ? selectedNotes.map(note => CONFIG.noteHeaders.indexOf(note)).filter(i => i >= 0)
      : Array.from({ length: CONFIG.cols }, (_, index) => index)
  }, [selectedNotes])

  const effectiveFamilies = useMemo(() => {
    return new Set(allowedRows.map((rowIndex) => rowMeta[rowIndex]?.familyId).filter(Boolean))
  }, [allowedRows, rowMeta])

  const effectiveLabels = useMemo(() => {
    return new Set(allowedRows.map((rowIndex) => rowMeta[rowIndex]?.label).filter(Boolean))
  }, [allowedRows, rowMeta])

  const cells = useMemo(() => {
    return Array.from({ length: CONFIG.rows * CONFIG.cols }, (_, index) => {
      const row = Math.floor(index / CONFIG.cols)
      const col = index % CONFIG.cols
      const isActive = row === state.row && col === state.col
      const isRowAllowed = allowedRows.includes(row)
      const isColAllowed = allowedCols.includes(col)
      const isEnabled = isRowAllowed && isColAllowed
      const isDimmed = !isEnabled

      return {
        key: `${row}-${col}`,
        isActive,
        isEnabled,
        isDimmed,
        text: isActive ? String(state.region) : ''
      }
    })
  }, [state, allowedRows, allowedCols, rowMeta])

  useEffect(() => {
    historyRef.current = [state]
    historyIndexRef.current = 0

    return () => {
      if (!timerRef.current) {
        return
      }

      clearInterval(timerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!isRunning) {
      return
    }

    if (timerRef.current) {
      clearInterval(timerRef.current)
    }

    timerRef.current = setInterval(() => {
      goForward(true)
    }, intervalMs)

    return () => {
      if (!timerRef.current) {
        return
      }

      clearInterval(timerRef.current)
    }
  }, [isRunning, intervalMs])

  function pushHistory(nextState) {
    if (!nextState) {
      return
    }

    const currentIndex = historyIndexRef.current
    const currentHistory = historyRef.current
    const trimmed = currentIndex < currentHistory.length - 1
      ? currentHistory.slice(0, currentIndex + 1)
      : currentHistory

    trimmed.push(nextState)
    historyRef.current = trimmed
    historyIndexRef.current = trimmed.length - 1
  }

  function applyState(nextState, shouldPushToHistory = false) {
    if (!nextState) {
      return
    }

    if (shouldPushToHistory) {
      pushHistory(nextState)
    }

    setState(nextState)
  }

  function generateNewState() {
    const nextState = createRandomState(allowedRows, allowedCols, allowedRegions)
    applyState(nextState, true)
  }

  function toggleFamily(familyId) {
    setSelectedFamilies((current) => {
      if (current.includes(familyId)) {
        return current.filter((item) => item !== familyId)
      }

      return [...current, familyId]
    })
  }

  function toggleLabel(label) {
    setSelectedLabels((current) => {
      if (current.includes(label)) {
        return current.filter((item) => item !== label)
      }

      return [...current, label]
    })
  }

  function handleCellClick(row, col) {
    const nextState = {
      row,
      col,
      region: state.region
    }

    applyState(nextState, true)
  }

  function setRegion(region) {
    const numericRegion = Number(region)

    if (numericRegion < CONFIG.regionMin || numericRegion > CONFIG.regionMax) {
      return
    }

    setSelectedRegions((current) => {
      const nextSelected = current.includes(numericRegion)
        ? current.filter((item) => item !== numericRegion)
        : [...current, numericRegion].sort((a, b) => a - b)

      const nextRegion = nextSelected.length
        ? numericRegion
        : numericRegion

      applyState({
        ...state,
        region: nextRegion
      }, true)

      return nextSelected
    })
  }

  function start() {
    setIsRunning(true)
  }

  function stop() {
    setIsRunning(false)
  }

  function goBack() {
    const currentIndex = historyIndexRef.current

    if (currentIndex <= 0) {
      return
    }

    historyIndexRef.current = currentIndex - 1
    applyState(historyRef.current[historyIndexRef.current])
  }

  function goForward(fromTimer = false) {
    const currentIndex = historyIndexRef.current
    const history = historyRef.current

    if (!fromTimer && currentIndex < history.length - 1) {
      historyIndexRef.current = currentIndex + 1
      applyState(historyRef.current[historyIndexRef.current])
      return
    }

    generateNewState()
  }

  const noteName = CONFIG.noteHeaders[state.col] || '-'
  const rowLabel = rowMeta[state.row]?.label || '-'
  useEffect(() => {
    if (!allowedRows.length || allowedRows.includes(state.row)) {
      return
    }

    const nextState = createRandomState(allowedRows)
    historyRef.current = [nextState]
    historyIndexRef.current = 0
    setState(nextState)
  }, [allowedRows, state.row])

  useEffect(() => {
    const rowAllowed = allowedRows.includes(state.row)
    const colAllowed = allowedCols.includes(state.col)
    const regionAllowed = allowedRegions.includes(state.region)

    if (rowAllowed && colAllowed && regionAllowed) {
      return
    }

    const nextState = createRandomState(allowedRows, allowedCols, allowedRegions)
    historyRef.current = [nextState]
    historyIndexRef.current = 0
    setState(nextState)
  }, [allowedRows, allowedCols, allowedRegions, state.row, state.col, state.region])

  function toggleNote(note) {
    setSelectedNotes((current) => {
      if (current.includes(note)) {
        return current.filter((n) => n !== note)
      }
      return [...current, note]
    })
  }

  const noteVideo = CONFIG.noteVideos[noteName]
  const videoLink = noteVideo ? buildYoutubeLink(noteVideo.seconds) : CONFIG.youtubeBaseUrl

  return (
    <div className="h-screen overflow-hidden bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.18),_transparent_24%),linear-gradient(180deg,_#0b0f14_0%,_#05070a_100%)] text-neutral-100 p-2.5 md:p-3">
      <div className="max-w-[1440px] h-full mx-auto flex flex-col gap-2.5 md:gap-3">
        <div className="rounded-[28px] border border-white/[0.05] bg-white/[0.06] backdrop-blur-2xl p-3 md:p-3.5 shadow-[0_18px_50px_rgba(0,0,0,0.35)]">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-[11px] uppercase tracking-[0.22em] text-emerald-200">
                <TimerReset size={13} />
                Treino harmônico
              </div>
              <div className="mt-2 text-xl md:text-2xl font-semibold text-white">Sorteio de nota, escala, acorde ou arpejo e região</div>
              
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-[22px] border border-white/10 bg-black/20 px-2.5 py-2">
              <IconButton onClick={start} active={isRunning} title="Play">
                <Play size={18} />
              </IconButton>
              <IconButton onClick={stop} title="Stop">
                <Square size={18} />
              </IconButton>
              <IconButton onClick={goBack} title="Pra trás">
                <SkipBack size={18} />
              </IconButton>
              <IconButton onClick={() => goForward(false)} title="Pra frente">
                <SkipForward size={18} />
              </IconButton>
            </div>
          </div>

          </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2.5 md:gap-3">
          <InfoCard label="Tonalidade" value={noteName} accent />
          <InfoCard label="Escala, acorde ou arpejo" value={rowLabel} />
          <RegionSelector region={state.region} setRegion={setRegion} selectedRegions={selectedRegions} />
          <InfoLinkCard label="Drone no YouTube" text={noteVideo ? `${noteName} no vídeo` : 'Abrir vídeo'} href={videoLink} />
          <TimeSelector intervalMs={intervalMs} setIntervalMs={setIntervalMs} />
        </div>

        <div className="rounded-[28px] border border-white/10 bg-white/[0.06] backdrop-blur-2xl p-2.5 md:p-3 shadow-[0_18px_50px_rgba(0,0,0,0.35)] flex-1 min-h-0 overflow-hidden">
          <div className="h-full w-full rounded-[22px] border border-transparent bg-black/20 p-2 md:p-2.5 overflow-x-auto overflow-y-hidden">
            <div
              className="grid h-full w-full gap-1.5 md:gap-2"
              style={{
                gridTemplateColumns: '150px 128px repeat(12, 58px)',
                gridTemplateRows: `36px repeat(${CONFIG.rows}, 26px)`
              }}
            >
              <div className="rounded-2xl border border-white/10 bg-white/[0.07]" />
              <div className="rounded-2xl border border-white/10 bg-white/[0.07]" />

              {CONFIG.noteHeaders.map((note) => {
                const isSelected = selectedNotes.includes(note)
                const isDimmed = selectedNotes.length > 0 && !isSelected

                return (
                  <TopNotePill
                    key={note}
                    selected={isSelected}
                    dimmed={isDimmed}
                    onClick={() => toggleNote(note)}
                  >
                    {note}
                  </TopNotePill>
                )
              })}

              {rowMeta.map((meta, index) => {
                if (!meta.showGroup) {
                  return null
                }

                return (
                  <GroupBlock
                    key={`group-${meta.group}-${index}`}
                    selected={effectiveFamilies.has(meta.familyId)}
                    dimmed={(selectedFamilies.length > 0 || selectedLabels.length > 0) && !effectiveFamilies.has(meta.familyId)}
                    onClick={() => toggleFamily(meta.familyId)}
                    style={{ gridColumn: 1, gridRow: `${index + 2} / span ${meta.span}` }}
                  >
                    {meta.group}
                  </GroupBlock>
                )
              })}

              {rowMeta.map((meta, index) => (
                <div key={`label-${meta.group}-${meta.label}-${index}`} style={{ gridColumn: 2, gridRow: index + 2 }}>
                  <RowPill
                    selected={effectiveLabels.has(meta.label)}
                    dimmed={(selectedFamilies.length > 0 || selectedLabels.length > 0) && !effectiveLabels.has(meta.label)}
                    onClick={() => toggleLabel(meta.label)}
                  >
                    {meta.label}
                  </RowPill>
                </div>
              ))}

              {rowMeta.flatMap((meta, rowIndex) => {
                return Array.from({ length: CONFIG.cols }, (_, colIndex) => {
                  const cell = cells[rowIndex * CONFIG.cols + colIndex]

                  return (
                    <div
                      key={cell.key}
                      style={{ gridColumn: colIndex + 3, gridRow: rowIndex + 2 }}
                    >
                      <GridCell
                        active={cell.isActive}
                        enabled={cell.isEnabled}
                        dimmed={cell.isDimmed}
                        onClick={() => handleCellClick(rowIndex, colIndex)}
                      >
                        {cell.text}
                      </GridCell>
                    </div>
                  )
                })
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function InfoCard({ label, value, accent = false }) {
  return (
    <div className={`rounded-[22px] border backdrop-blur-2xl p-3 shadow-[0_14px_30px_rgba(0,0,0,0.22)] ${accent ? 'border-emerald-300/20 bg-emerald-400/[0.08]' : 'border-white/10 bg-white/[0.07]'}`}>
      <div className="text-[10px] uppercase tracking-[0.16em] text-neutral-400">{label}</div>
      <div className={`mt-1.5 font-semibold leading-tight ${accent ? 'text-emerald-200 text-2xl md:text-3xl' : 'text-white text-xl md:text-2xl'}`}>{value}</div>
    </div>
  )
}

function InfoLinkCard({ label, text, href }) {
  return (
    <div className="rounded-[22px] border border-white/10 bg-white/[0.07] backdrop-blur-2xl p-3 shadow-[0_14px_30px_rgba(0,0,0,0.22)]">
      <div className="text-[10px] uppercase tracking-[0.16em] text-neutral-400">{label}</div>
      <a href={href} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-2 text-base md:text-lg font-semibold text-emerald-300 hover:text-emerald-200 transition-colors leading-tight">
        <span>{text}</span>
        <ExternalLink size={15} />
      </a>
    </div>
  )
}

function TopNotePill({ children, selected = false, dimmed = false, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`h-[36px] min-w-[58px] rounded-2xl border text-sm font-semibold flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-all ${selected ? 'bg-emerald-300 text-black border-emerald-200' : dimmed ? 'bg-white/[0.03] text-neutral-500 border-white/[0.05] opacity-40' : 'bg-white/[0.09] text-white border-white/10 hover:bg-white/[0.14]'}`}
    >
      {children}
    </button>
  )
}



function RowPill({ children, selected = false, dimmed = false, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-[26px] w-full rounded-2xl border text-[11px] md:text-xs font-medium flex items-center justify-center text-center px-2 leading-tight shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-all ${selected ? 'border-emerald-200 bg-emerald-300 text-black' : dimmed ? 'border-white/[0.05] bg-white/[0.03] text-neutral-500 opacity-45' : 'border-white/10 bg-white/[0.05] text-neutral-100 hover:bg-white/[0.08]'}`}
    >
      {children}
    </button>
  )
}

function GroupBlock({ children, selected = false, dimmed = false, onClick, style }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-[20px] border text-xs md:text-sm font-semibold flex items-center justify-center text-center px-2 leading-tight min-h-[26px] transition-all ${selected ? 'border-emerald-200 bg-emerald-300 text-black' : dimmed ? 'border-white/[0.05] bg-white/[0.03] text-neutral-500 opacity-45' : 'border-white/10 bg-white/[0.07] text-neutral-100 hover:bg-white/[0.1]'}`}
      style={style}
    >
      {children}
    </button>
  )
}







function GridCell({ children, active, enabled = false, dimmed = false, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-[26px] min-w-[58px] rounded-2xl border text-sm font-bold flex items-center justify-center transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] ${active ? 'border-emerald-200/70 bg-emerald-300 text-black shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_8px_20px_rgba(16,185,129,0.18)] scale-[1.02]' : enabled ? 'border-emerald-400/20 bg-emerald-400/[0.08] text-transparent hover:bg-emerald-400/[0.12]' : dimmed ? 'border-white/[0.04] bg-white/[0.02] text-transparent opacity-22' : 'border-white/[0.06] bg-white/[0.045] text-transparent'} ${dimmed ? 'cursor-not-allowed' : 'cursor-pointer'}`}
      disabled={dimmed}
    >
      {children}
    </button>
  )
}

function FilterPanel({ title, options, selected, onToggle, onClear }) {
  return (
    <div className="rounded-[20px] border border-white/10 bg-white/[0.04] p-2.5">
      <div className="flex items-center justify-between gap-3 mb-2">
        <div className="text-xs font-medium text-neutral-200">{title}</div>
        <button onClick={onClear} className="text-[11px] text-neutral-400 hover:text-white transition-colors">
          Limpar
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const isSelected = selected.includes(option.id)

          return (
            <button
              key={option.id}
              onClick={() => onToggle(option.id)}
              className={`px-2.5 py-1.5 rounded-2xl text-[11px] md:text-xs border transition-all ${isSelected ? 'bg-emerald-300 text-black border-emerald-200 shadow-lg shadow-emerald-500/20' : 'bg-white/5 text-neutral-200 border-white/10 hover:bg-white/10'}`}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function IconButton({ children, onClick, title, active = false }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`h-14 w-14 md:h-16 md:w-16 rounded-2xl border flex items-center justify-center transition-all ${active ? 'bg-emerald-300 text-black border-emerald-200 shadow-lg shadow-emerald-500/20 scale-[1.04]' : 'bg-white/5 text-neutral-100 border-white/10 hover:bg-white/10 hover:-translate-y-0.5'}`}
    >
      {children}
    </button>
  )
}

function TimeSelector({ intervalMs, setIntervalMs }) {
  return (
    <div className="rounded-[22px] border border-white/10 bg-white/[0.07] backdrop-blur-2xl p-3 shadow-[0_14px_30px_rgba(0,0,0,0.22)]">
      <div className="text-[10px] uppercase tracking-[0.16em] text-neutral-400 mb-1">Tempo</div>
      <div className="flex flex-wrap gap-1.5">
        {CONFIG.intervalOptions.map((option) => (
          <button
            key={option}
            onClick={() => setIntervalMs(option)}
            className={`px-2 py-1 rounded-xl text-[11px] border transition-all ${intervalMs === option ? 'bg-emerald-300 text-black border-emerald-200' : 'bg-white/5 text-neutral-200 border-white/10 hover:bg-white/10'}`}
          >
            {formatIntervalLabel(option)}
          </button>
        ))}
      </div>
    </div>
  )
}

function RegionSelector({ region, setRegion, selectedRegions }) {
  return (
    <div className="rounded-[22px] border border-white/10 bg-white/[0.07] backdrop-blur-2xl p-3 shadow-[0_14px_30px_rgba(0,0,0,0.22)]">
      <div className="text-[10px] uppercase tracking-[0.16em] text-neutral-400 mb-1">Região CAGED</div>
      <div className="flex flex-wrap gap-1.5">
        {[1, 2, 3, 4, 5].map((option) => {
          const isSelected = selectedRegions.includes(option)
          const isCurrent = region === option

          return (
            <button
              key={option}
              onClick={() => setRegion(option)}
              className={`px-2.5 py-1 rounded-xl text-[11px] border transition-all ${isSelected ? 'bg-emerald-300 text-black border-emerald-200' : isCurrent ? 'bg-emerald-400/20 text-emerald-200 border-emerald-400/30' : 'bg-white/5 text-neutral-200 border-white/10 hover:bg-white/10'}`}
              title={isSelected ? 'Região ativa no filtro' : 'Clique para usar como região e filtro'}
            >
              {option}
            </button>
          )
        })}
      </div>
      
    </div>
  )
}

function formatIntervalLabel(ms) {
  const options = {
    1000: '1s',
    5000: '5s',
    10000: '10s',
    30000: '30s',
    60000: '1 min',
    150000: '2 min 30',
    300000: '5 min',
    600000: '10 min',
    900000: '15 min'
  }

  return options[ms] || `${ms} ms`
}
