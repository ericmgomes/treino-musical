import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Play, Square, SkipBack, SkipForward, ExternalLink, TimerReset } from 'lucide-react'
import { Analytics } from '@vercel/analytics/react'
import { CONFIG } from './config'

const YOUTUBE_ORIGIN = typeof window !== 'undefined' ? window.location.origin : 'http://localhost'

function getRowTooltip(meta) {
  const labelDescription = CONFIG.tooltipLabels[meta.label] || meta.label
  return CONFIG.tooltipText.rowFormat
    .replace('{group}', meta.group)
    .replace('{label}', labelDescription)
}

function getRegionTooltip(option, isSelected, isCurrent) {
  const states = []

  if (isCurrent) {
    states.push(CONFIG.tooltipText.regionCurrent)
  }

  if (isSelected) {
    states.push(CONFIG.tooltipText.regionSelected)
  }

  const baseLabel = CONFIG.tooltipText.regionBase.replace('{region}', option)

  return states.length
    ? `${baseLabel} (${states.join(', ')})`
    : baseLabel
}

function getNoteTooltip(note) {
  return CONFIG.tooltipText.noteFilter.replace('{note}', note)
}

function getGroupTooltip(group) {
  return CONFIG.tooltipText.groupFilter.replace('{group}', group)
}

function getIntervalTooltip(option) {
  return CONFIG.tooltipText.intervalSet.replace('{interval}', formatIntervalLabel(option))
}

function getGridCellTooltip(note, label, region) {
  return CONFIG.tooltipText.gridCell
    .replace('{note}', note)
    .replace('{label}', label)
    .replace('{region}', region)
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

function buildYoutubeEmbedUrl(seconds) {
  const params = new URLSearchParams({
    autoplay: '1',
    controls: '1',
    enablejsapi: '1',
    start: String(seconds),
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    origin: YOUTUBE_ORIGIN
  })

  return `https://www.youtube.com/embed/${CONFIG.youtubeVideoId}?${params.toString()}`
}

function pauseYoutubeEmbed(iframe) {
  if (!iframe?.contentWindow) {
    return
  }

  iframe.contentWindow.postMessage(
    JSON.stringify({
      event: 'command',
      func: 'pauseVideo',
      args: []
    }),
    'https://www.youtube.com'
  )
}

function playYoutubeEmbed(iframe) {
  if (!iframe?.contentWindow) {
    return
  }

  iframe.contentWindow.postMessage(
    JSON.stringify({
      event: 'command',
      func: 'playVideo',
      args: []
    }),
    'https://www.youtube.com'
  )
}

function seekYoutubeEmbed(iframe, seconds) {
  if (!iframe?.contentWindow) {
    return
  }

  iframe.contentWindow.postMessage(
    JSON.stringify({
      event: 'command',
      func: 'seekTo',
      args: [seconds, true]
    }),
    'https://www.youtube.com'
  )
}

function queryYoutubeCurrentTime(iframe) {
  if (!iframe?.contentWindow) {
    return
  }

  iframe.contentWindow.postMessage(
    JSON.stringify({
      event: 'command',
      func: 'getCurrentTime',
      args: []
    }),
    'https://www.youtube.com'
  )
}

export default function App() {
  const timerRef = useRef(null)
  const historyRef = useRef([])
  const historyIndexRef = useRef(-1)
  const youtubeIframeRef = useRef(null)
  const previousNoteNameRef = useRef('')
  const segmentGuardIntervalRef = useRef(null)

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
      ? selectedNotes.map((note) => CONFIG.noteHeaders.indexOf(note)).filter((i) => i >= 0)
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

      if (segmentGuardIntervalRef.current) {
        clearInterval(segmentGuardIntervalRef.current)
      }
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

  function toggleNote(note) {
    setSelectedNotes((current) => {
      if (current.includes(note)) {
        return current.filter((n) => n !== note)
      }

      return [...current, note]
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

      applyState(
        {
          ...state,
          region: numericRegion
        },
        true
      )

      return nextSelected
    })
  }

  function start() {
    setIsRunning(true)
    playYoutubeEmbed(youtubeIframeRef.current)
  }

  function stop() {
    setIsRunning(false)
    pauseYoutubeEmbed(youtubeIframeRef.current)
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
  const noteVideo = CONFIG.noteVideos[noteName]
  const videoLink = noteVideo ? buildYoutubeLink(noteVideo.seconds) : CONFIG.youtubeBaseUrl
  const embedUrl = noteVideo ? buildYoutubeEmbedUrl(noteVideo.seconds) : buildYoutubeEmbedUrl(0)
  const noteStartSeconds = noteVideo?.seconds ?? 0
  const selectedIntervalSeconds = intervalMs / 1000
  const effectiveSegmentDurationSeconds = Math.min(CONFIG.noteSegmentDurationSeconds, selectedIntervalSeconds)
  const noteEndSeconds = noteStartSeconds + effectiveSegmentDurationSeconds
  const embedKey = `${noteName}-${noteStartSeconds}`

  useEffect(() => {
    if (!isRunning) {
      previousNoteNameRef.current = noteName
      return
    }

    if (previousNoteNameRef.current && previousNoteNameRef.current !== noteName) {
      const resumeTimeout = window.setTimeout(() => {
        seekYoutubeEmbed(youtubeIframeRef.current, noteStartSeconds)
        playYoutubeEmbed(youtubeIframeRef.current)
      }, 250)

      previousNoteNameRef.current = noteName

      return () => {
        window.clearTimeout(resumeTimeout)
      }
    }

    previousNoteNameRef.current = noteName
  }, [isRunning, noteName, noteStartSeconds])

  useEffect(() => {
    function handleYoutubeMessage(event) {
      if (event.origin !== 'https://www.youtube.com') {
        return
      }

      let payload

      try {
        payload = typeof event.data === 'string' ? JSON.parse(event.data) : event.data
      } catch {
        return
      }

      if (typeof payload?.info !== 'number') {
        return
      }

      if (payload.info >= noteEndSeconds) {
        seekYoutubeEmbed(youtubeIframeRef.current, noteStartSeconds)

        if (isRunning) {
          playYoutubeEmbed(youtubeIframeRef.current)
        }
      }
    }

    window.addEventListener('message', handleYoutubeMessage)

    return () => {
      window.removeEventListener('message', handleYoutubeMessage)
    }
  }, [isRunning, noteEndSeconds, noteStartSeconds])

  useEffect(() => {
    if (segmentGuardIntervalRef.current) {
      clearInterval(segmentGuardIntervalRef.current)
    }

    if (!isRunning) {
      return
    }

    segmentGuardIntervalRef.current = window.setInterval(() => {
      queryYoutubeCurrentTime(youtubeIframeRef.current)
    }, 3000)

    return () => {
      if (segmentGuardIntervalRef.current) {
        clearInterval(segmentGuardIntervalRef.current)
      }
    }
  }, [isRunning, embedKey])

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.18),_transparent_24%),linear-gradient(180deg,_#0b0f14_0%,_#05070a_100%)] text-neutral-100 p-2.5 sm:p-3">
      <div className="w-full max-w-none 2xl:max-w-[1440px] 2xl:mx-auto flex flex-col gap-2.5 sm:gap-3 min-h-screen">
        <div className="rounded-[28px] border border-white/10 bg-white/[0.06] backdrop-blur-2xl p-3 sm:p-3.5 shadow-[0_18px_50px_rgba(0,0,0,0.35)]">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-[11px] uppercase tracking-[0.22em] text-emerald-200">
                <TimerReset size={13} />
                Treino harmônico
              </div>
              <div className="mt-2 text-lg sm:text-xl lg:text-2xl font-semibold text-white">Sorteio de nota, escala, acorde ou arpejo e região</div>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-[22px] border border-white/10 bg-black/20 px-2.5 py-2 self-start xl:self-auto">
              <IconButton onClick={start} active={isRunning} title="Play">
                <Play size={20} />
              </IconButton>
              <IconButton onClick={stop} title="Stop">
                <Square size={20} />
              </IconButton>
              <IconButton onClick={goBack} title="Pra trás">
                <SkipBack size={20} />
              </IconButton>
              <IconButton onClick={() => goForward(false)} title="Pra frente">
                <SkipForward size={20} />
              </IconButton>
            </div>
          </div>
        </div>

        <div className="-mx-2.5 px-2.5 overflow-x-auto overflow-y-hidden sm:mx-0 sm:px-0">
          <div className="flex gap-2.5 min-w-max sm:grid sm:min-w-0 sm:grid-cols-2 2xl:grid-cols-5 sm:gap-3">
            <div className="w-[220px] sm:w-auto shrink-0">
              <InfoCard label="Tonalidade" value={noteName} accent />
            </div>
            <div className="w-[240px] sm:w-auto shrink-0">
              <InfoCard label="Escala, acorde ou arpejo" value={rowLabel} />
            </div>
            <div className="w-[220px] sm:w-auto shrink-0">
              <RegionSelector region={state.region} setRegion={setRegion} selectedRegions={selectedRegions} />
            </div>
            <div className="w-[220px] sm:w-auto shrink-0">
              <InfoLinkCard
                label="Drone no YouTube"
                text={noteVideo ? `${noteName} no vídeo` : 'Abrir vídeo'}
                href={videoLink}
                embedUrl={embedUrl}
                embedKey={embedKey}
                noteName={noteName}
                iframeRef={youtubeIframeRef}
              />
            </div>
            <div className="w-[220px] sm:w-auto shrink-0">
              <TimeSelector intervalMs={intervalMs} setIntervalMs={setIntervalMs} />
            </div>
          </div>
        </div>

        <div className="rounded-[28px] border border-white/10 bg-white/[0.06] backdrop-blur-2xl p-2 sm:p-2.5 shadow-[0_18px_50px_rgba(0,0,0,0.35)] flex-1 min-h-0 overflow-hidden">
          <div className="rounded-[22px] bg-black/20 h-full w-full overflow-auto overscroll-contain">
            <div className="w-max min-w-full p-1.5 sm:p-2 relative">
              <div
                className="grid gap-1 sm:gap-1"
                style={{
                  gridTemplateColumns: '90px 70px repeat(12, 58px)',
                  gridTemplateRows: `32px repeat(${CONFIG.rows}, 24px)`
                }}
              >
                <div className="rounded-2xl border border-transparent bg-[#0e131a] sticky top-0 left-0 z-50" />
                <div className="rounded-2xl border border-transparent bg-[#0e131a] sticky top-0 z-50" style={{ left: '92px' }} />

                {CONFIG.noteHeaders.map((note) => {
                  const isSelected = selectedNotes.includes(note)
                  const isDimmed = selectedNotes.length > 0 && !isSelected

                  return (
                    <TopNotePill
                      key={note}
                      selected={isSelected}
                      dimmed={isDimmed}
                      onClick={() => toggleNote(note)}
                      title={getNoteTooltip(note)}
                      style={{ top: 0 }}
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
                      title={getGroupTooltip(meta.group)}
                      style={{ gridColumn: 1, gridRow: `${index + 2} / span ${meta.span}`, left: 0 }}
                    >
                      {meta.group}
                    </GroupBlock>
                  )
                })}

                {rowMeta.map((meta, index) => (
                  <div key={`label-${meta.group}-${meta.label}-${index}`} style={{ gridColumn: 2, gridRow: index + 2, left: '92px' }} className="sticky z-40 bg-[#0e131a] rounded-2xl">
                    <RowPill
                      selected={effectiveLabels.has(meta.label)}
                      dimmed={(selectedFamilies.length > 0 || selectedLabels.length > 0) && !effectiveLabels.has(meta.label)}
                      onClick={() => toggleLabel(meta.label)}
                      title={getRowTooltip(meta)}
                    >
                      {meta.label}
                    </RowPill>
                  </div>
                ))}

                {rowMeta.flatMap((meta, rowIndex) => {
                  return Array.from({ length: CONFIG.cols }, (_, colIndex) => {
                    const cell = cells[rowIndex * CONFIG.cols + colIndex]

                    return (
                      <div key={cell.key} style={{ gridColumn: colIndex + 3, gridRow: rowIndex + 2 }}>
                        <GridCell
                          active={cell.isActive}
                          enabled={cell.isEnabled}
                          dimmed={cell.isDimmed}
                          onClick={() => handleCellClick(rowIndex, colIndex)}
                          title={getGridCellTooltip(CONFIG.noteHeaders[colIndex], rowMeta[rowIndex]?.label || '-', state.region)}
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
      <Analytics />
    </div>
  )
}

function InfoCard({ label, value, accent = false }) {
  return (
    <div className={`rounded-[18px] border backdrop-blur-2xl p-2 shadow-[0_14px_30px_rgba(0,0,0,0.22)] ${accent ? 'border-emerald-300/20 bg-emerald-400/[0.08]' : 'border-white/10 bg-white/[0.07]'}`}>
      <div className="text-[9px] uppercase tracking-[0.14em] text-neutral-400">{label}</div>
      <div className={`mt-1.5 font-semibold leading-tight break-words ${accent ? 'text-emerald-200 text-xl md:text-2xl' : 'text-white text-lg md:text-xl'}`}>{value}</div>
    </div>
  )
}

function InfoLinkCard({ label, text, href, embedUrl, embedKey, noteName, iframeRef }) {
  return (
    <div className="rounded-[18px] border border-white/10 bg-white/[0.07] backdrop-blur-2xl p-2 shadow-[0_10px_24px_rgba(0,0,0,0.22)] h-full">
      <div className="text-[9px] uppercase tracking-[0.14em] text-neutral-400">{label}</div>
      <div className="mt-1.5 flex flex-col gap-2">
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/30">
          <iframe
            key={embedKey}
            ref={iframeRef}
            title={CONFIG.tooltipText.embeddedPlayer.replace('{note}', noteName)}
            src={embedUrl}
            className="h-14 w-full opacity-0 pointer-events-none"
            allow="autoplay; encrypted-media; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="text-sm md:text-base font-semibold text-emerald-300 leading-tight break-words">{text}</div>
          <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs md:text-sm font-medium text-neutral-300 hover:text-white transition-colors whitespace-nowrap">
            <span>Abrir</span>
            <ExternalLink size={14} />
          </a>
        </div>
      </div>
    </div>
  )
}

function TopNotePill({ children, selected = false, dimmed = false, onClick, style, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={style}
      title={title}
      aria-label={title}
      className={`h-[32px] min-w-[58px] rounded-2xl border text-sm font-semibold flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-all sticky top-0 z-40 ${selected ? 'bg-emerald-300 text-black border-emerald-200' : dimmed ? 'bg-[#0e131a] text-neutral-500 border-white/[0.05] opacity-40' : 'bg-[#0e131a] text-white border-white/10 hover:bg-[#131b24]'}`}
    >
      {children}
    </button>
  )
}

function RowPill({ children, selected = false, dimmed = false, onClick, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`h-[24px] w-full rounded-2xl border text-[11px] md:text-xs font-medium flex items-center justify-center text-center px-2 leading-tight shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-all bg-[#0e131a] ${selected ? 'border-emerald-200 bg-emerald-300 text-black' : dimmed ? 'border-white/[0.05] text-neutral-500 opacity-45' : 'border-white/10 text-neutral-100 hover:bg-[#131b24]'}`}
    >
      {children}
    </button>
  )
}

function GroupBlock({ children, selected = false, dimmed = false, onClick, style, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`rounded-[20px] border text-xs md:text-sm font-semibold flex items-center justify-center text-center px-2 leading-tight min-h-[24px] transition-all sticky z-40 bg-[#0e131a] ${selected ? 'border-emerald-200 bg-emerald-300 text-black' : dimmed ? 'border-white/[0.05] text-neutral-500 opacity-45' : 'border-white/10 text-neutral-100 hover:bg-[#131b24]'}`}
      style={style}
    >
      {children}
    </button>
  )
}

function GridCell({ children, active, enabled = false, dimmed = false, onClick, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`h-[24px] min-w-[58px] rounded-2xl border text-sm font-bold flex items-center justify-center transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] ${active ? 'border-emerald-200/70 bg-emerald-300 text-black shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_8px_20px_rgba(16,185,129,0.18)] scale-[1.02]' : enabled ? 'border-emerald-400/20 bg-emerald-400/[0.08] text-transparent hover:bg-emerald-400/[0.12]' : dimmed ? 'border-white/[0.04] bg-white/[0.02] text-transparent opacity-22' : 'border-white/[0.06] bg-white/[0.045] text-transparent'} ${dimmed ? 'cursor-not-allowed' : 'cursor-pointer'}`}
      disabled={dimmed}
    >
      {children}
    </button>
  )
}

function RegionSelector({ region, setRegion, selectedRegions }) {
  return (
    <div className="rounded-[18px] border border-white/10 bg-white/[0.07] backdrop-blur-2xl p-2 shadow-[0_10px_24px_rgba(0,0,0,0.22)] h-full">
      <div className="text-[9px] uppercase tracking-[0.14em] text-neutral-400 mb-1">Região CAGED</div>
      <div className="flex flex-wrap gap-1">
        {[1, 2, 3, 4, 5].map((option) => {
          const isSelected = selectedRegions.includes(option)
          const isCurrent = region === option

          return (
            <button
              key={option}
              onClick={() => setRegion(option)}
              title={getRegionTooltip(option, isSelected, isCurrent)}
              aria-label={getRegionTooltip(option, isSelected, isCurrent)}
              className={`px-2 py-0.5 rounded-xl text-[11px] border transition-all ${isSelected ? 'bg-emerald-300 text-black border-emerald-200' : isCurrent ? 'bg-emerald-400/20 text-emerald-200 border-emerald-400/30' : 'bg-white/5 text-neutral-200 border-white/10 hover:bg-white/10'}`}
            >
              {option}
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
      aria-label={title}
      className={`h-12 w-12 sm:h-14 sm:w-14 md:h-16 md:w-16 rounded-2xl border flex items-center justify-center transition-all ${active ? 'bg-emerald-300 text-black border-emerald-200 shadow-lg shadow-emerald-500/20 scale-[1.04]' : 'bg-white/5 text-neutral-100 border-white/10 hover:bg-white/10 hover:-translate-y-0.5'}`}
    >
      {children}
    </button>
  )
}

function TimeSelector({ intervalMs, setIntervalMs }) {
  return (
    <div className="rounded-[18px] border border-white/10 bg-white/[0.07] backdrop-blur-2xl p-2 shadow-[0_10px_24px_rgba(0,0,0,0.22)] h-full">
      <div className="text-[9px] uppercase tracking-[0.14em] text-neutral-400 mb-1">Tempo</div>
      <div className="flex flex-wrap gap-1">
        {CONFIG.intervalOptions.map((option) => (
          <button
            key={option}
            onClick={() => setIntervalMs(option)}
            title={getIntervalTooltip(option)}
            aria-label={getIntervalTooltip(option)}
            className={`px-2 py-1 rounded-xl text-[11px] border transition-all ${intervalMs === option ? 'bg-emerald-300 text-black border-emerald-200' : 'bg-white/5 text-neutral-200 border-white/10 hover:bg-white/10'}`}
          >
            {formatIntervalLabel(option)}
          </button>
        ))}
      </div>
    </div>
  )
}

function formatIntervalLabel(ms) {
  return CONFIG.intervalLabels[ms] || `${ms} ms`
}
