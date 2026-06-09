import { useState, useCallback, useRef, useEffect } from 'react'
import './App.css'

const PHOTOS = Array.from({ length: 29 }, (_, i) => `/photos/photo_${String(i).padStart(2, '0')}.png`)

const GRADIENTS = [
  { name: 'Fairy',     stops: ['#ffc6e0','#e0aaff','#b8c0ff','#ffd6e7','#ffe5a0','#ffc8dd','#d4b8ff'] },
  { name: 'Sunset',   stops: ['#ff9a9e','#fad0c4','#ffecd2','#fcb69f','#ff9a9e'] },
  { name: 'Aurora',   stops: ['#a8edea','#fed6e3','#d299c2','#a8edea','#fef9d7'] },
  { name: 'Cotton',   stops: ['#fccb90','#d57eeb','#fccb90','#a1c4fd','#fccb90'] },
  { name: 'Bubblegum',stops: ['#ff9de2','#ffb3c6','#ffc8dd','#ffb3c6','#c77dff'] },
  { name: 'Galaxy',   stops: ['#667eea','#764ba2','#f953c6','#b91d73','#667eea'] },
  { name: 'Mint',     stops: ['#b2fefa','#d4fc79','#b2fefa','#96fbc4','#f9f586'] },
  { name: 'Rose Gold',stops: ['#f9d4d4','#f7b8b8','#e8a0bf','#fddcb5','#f9d4d4'] },
]

function randomGradient() {
  const angle = Math.floor(Math.random() * 360)
  const palette = GRADIENTS[Math.floor(Math.random() * GRADIENTS.length)]
  return { ...palette, angle }
}

const CROWN_W = 1000
const CROWN_H = Math.round(1000 * 992 / 4041)

const COLS = 14
const ROWS = 6
const CELL_W = CROWN_W / COLS
const CELL_H = CROWN_H / ROWS

function seededRandom(seed) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff
    return (s >>> 0) / 0xffffffff
  }
}

function generateLayout(seed) {
  const rng = seededRandom(seed)
  const shuffled = [...PHOTOS].sort(() => rng() - 0.5)
  const items = []
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const src = shuffled[(row * COLS + col) % shuffled.length]
      const x = col * CELL_W + (rng() - 0.5) * CELL_W * 0.4
      const y = row * CELL_H + (rng() - 0.5) * CELL_H * 0.4
      const rot = (rng() - 0.5) * 24
      const scale = 0.7 + rng() * 0.5
      items.push({ src, x, y, rot, scale, z: 0 })
    }
  }
  return items
}

export default function App() {
  const [seed, setSeed] = useState(42)
  const [layout, setLayout] = useState(() => {
    try {
      const saved = localStorage.getItem('crown-layout')
      if (saved) return JSON.parse(saved)
    } catch {}
    return generateLayout(42)
  })
  const [armed, setArmed] = useState(null)
  const [selected, setSelected] = useState(null)
  const [gradient, setGradient] = useState(() => {
    try {
      const saved = localStorage.getItem('crown-gradient')
      if (saved) return JSON.parse(saved)
    } catch {}
    return { ...GRADIENTS[0], angle: 125 }
  })

  const gradientCss = `linear-gradient(${gradient.angle}deg, ${gradient.stops.join(', ')})`

  useEffect(() => {
    localStorage.setItem('crown-layout', JSON.stringify(layout))
  }, [layout])

  useEffect(() => {
    localStorage.setItem('crown-gradient', JSON.stringify(gradient))
  }, [gradient])


  const [cmdHeld, setCmdHeld] = useState(false)
  const [altHeld, setAltHeld] = useState(false)
  const drag = useRef(null)
  const resizeDrag = useRef(null)
  const rotateDrag = useRef(null)
  const reorderRef = useRef(null)
  const imgSizes = useRef({})
  const stageRef = useRef(null)

  useEffect(() => {
    const down = (e) => {
      if (e.key === 'Meta') setCmdHeld(true)
      if (e.key === 'Alt')  setAltHeld(true)
    }
    const up = (e) => {
      if (e.key === 'Meta') setCmdHeld(false)
      if (e.key === 'Alt')  setAltHeld(false)
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [])

  const shuffle = useCallback(() => {
    const next = seed + 1
    setSeed(next)
    setLayout(generateLayout(next))
    setArmed(null)
    setSelected(null)
  }, [seed])

  const usageCount = PHOTOS.reduce((acc, src) => {
    acc[src] = layout.filter(p => p?.src === src).length
    return acc
  }, {})

  const handlePhotoClick = useCallback((i) => {
    if (armed) {
      setLayout(prev => prev.map((p, idx) => idx === i ? { ...p, src: armed } : p))
      setArmed(null)
      setSelected(null)
    } else {
      setSelected(i)
    }
  }, [armed, selected])

  const rotate = useCallback((delta) => {
    if (selected === null) return
    setLayout(prev => prev.map((p, i) => i === selected ? { ...p, rot: p.rot + delta } : p))
  }, [selected])

  const rescale = useCallback((delta) => {
    if (selected === null) return
    setLayout(prev => prev.map((p, i) =>
      i === selected ? { ...p, scale: Math.max(0.1, +(p.scale + delta).toFixed(2)) } : p
    ))
  }, [selected])

  const reorder = useCallback((delta) => {
    if (selected === null) return
    setLayout(prev => {
      if (selected >= prev.length) return prev
      const next = [...prev]
      const target = Math.max(0, Math.min(next.length - 1, selected + delta))
      const [item] = next.splice(selected, 1)
      if (!item) return prev
      next.splice(target, 0, item)
      return next
    })
    setSelected(s => s === null ? null : Math.max(0, s + delta))
  }, [selected])

  reorderRef.current = reorder

  const removeSelected = useCallback(() => {
    if (selected === null) return
    setLayout(prev => prev.filter((_, i) => i !== selected))
    setSelected(null)
  }, [selected])

  const addPhoto = useCallback((src) => {
    const s = src ?? PHOTOS[Math.floor(Math.random() * PHOTOS.length)]
    const x = Math.random() * (CROWN_W - 100)
    const y = Math.random() * (CROWN_H - 80)
    const rot = (Math.random() - 0.5) * 24
    const scale = 0.7 + Math.random() * 0.5
    setLayout(prev => [...prev, { src: s, x, y, rot, scale }])
  }, [])

  const rescaleAll = useCallback((src, delta) => {
    setLayout(prev => prev.map(p =>
      p.src === src ? { ...p, scale: Math.max(0.1, +(p.scale + delta).toFixed(2)) } : p
    ))
  }, [])

  const removeOneOf = useCallback((src) => {
    setLayout(prev => {
      const idx = [...prev].reverse().findIndex(p => p.src === src)
      if (idx === -1) return prev
      const realIdx = prev.length - 1 - idx
      return prev.filter((_, i) => i !== realIdx)
    })
  }, [])

  const onMouseDown = useCallback((e, i) => {
    if (armed || e.metaKey) return
    e.preventDefault()
    e.stopPropagation()
    setSelected(i)
    if (e.altKey) {
      // alt+drag → rotate around photo center
      const p = layout[i]
      const nat = imgSizes.current[p.src]
      const dh = 90 * p.scale
      const dw = nat ? (nat.w / nat.h) * 90 * p.scale : dh
      const stageRect = stageRef.current.getBoundingClientRect()
      const centerX = stageRect.left + p.x + dw / 2
      const centerY = stageRect.top  + p.y + dh / 2
      rotateDrag.current = {
        index: i,
        startRot: p.rot,
        startAngle: Math.atan2(e.clientY - centerY, e.clientX - centerX) * (180 / Math.PI),
        centerX,
        centerY,
      }
    } else {
      drag.current = {
        index: i,
        startMouseX: e.clientX,
        startMouseY: e.clientY,
        startX: layout[i].x,
        startY: layout[i].y,
      }
    }
  }, [armed, layout])

  const onCornerMouseDown = useCallback((e, i, corner) => {
    e.preventDefault()
    e.stopPropagation()
    resizeDrag.current = {
      index: i,
      corner,
      startScale: layout[i].scale,
      startMouseX: e.clientX,
      startMouseY: e.clientY,
    }
  }, [layout])

  useEffect(() => {
    const onMouseMove = (e) => {
      if (rotateDrag.current) {
        const { index, startRot, startAngle, centerX, centerY } = rotateDrag.current
        const angle = Math.atan2(e.clientY - centerY, e.clientX - centerX) * (180 / Math.PI)
        const newRot = startRot + (angle - startAngle)
        setLayout(prev => prev.map((p, i) => i === index ? { ...p, rot: newRot } : p))
        return
      }
      if (resizeDrag.current) {
        const { index, corner, startScale, startMouseX, startMouseY } = resizeDrag.current
        const dx = e.clientX - startMouseX
        const dy = e.clientY - startMouseY
        // project delta onto the corner's outward direction
        const signX = corner.includes('r') ? 1 : -1
        const signY = corner.includes('b') ? 1 : -1
        const delta = (dx * signX + dy * signY) / 160
        const newScale = Math.max(0.1, startScale + delta)
        setLayout(prev => prev.map((p, i) =>
          i === index ? { ...p, scale: +newScale.toFixed(2) } : p
        ))
        return
      }
      if (!drag.current) return
      const { index, startMouseX, startMouseY, startX, startY } = drag.current
      const newX = startX + e.clientX - startMouseX
      const newY = startY + e.clientY - startMouseY
      setLayout(prev => prev.map((p, i) =>
        i === index ? { ...p, x: newX, y: newY } : p
      ))
    }
    const onMouseUp = () => { drag.current = null; resizeDrag.current = null; rotateDrag.current = null }
    const onWheel = (e) => {
      if (!e.metaKey) return
      e.preventDefault()
      // scrolling down = deltaY positive = send backward (-1), up = bring forward (+1)
      reorderRef.current(e.deltaY > 0 ? -1 : 1)
    }
    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      window.removeEventListener('wheel', onWheel)
    }
  }, [])

  return (
    <div className="app" onClick={(e) => {
      if (e.target.classList.contains('app') || e.target.classList.contains('a4')) {
        setSelected(null)
        setArmed(null)
      }
    }}>
      <div className="toolbar no-print">
        <button onClick={shuffle}>🔀 Shuffle</button>
        {armed && <span className="hint armed">Click a photo on the crown to replace it</span>}
        {!armed && selected === null && <button onClick={() => window.print()}>🖨️ Print A4</button>}
        {!armed && selected === null && <span className="hint">Print → A4 landscape, no margins</span>}
      </div>

      <div className="gradient-bar no-print">
        {GRADIENTS.map((g) => (
          <button
            key={g.name}
            className={`grad-swatch ${gradient.name === g.name ? 'grad-active' : ''}`}
            style={{ background: `linear-gradient(125deg, ${g.stops.join(', ')})` }}
            onClick={() => setGradient({ ...g, angle: gradient.angle })}
            title={g.name}
          >
            <span>{g.name}</span>
          </button>
        ))}
        <div className="grad-sep" />
        <button className="grad-action" onClick={() => setGradient(randomGradient())}>🎲 Random</button>
        <label className="grad-angle">
          Angle
          <input
            type="range" min="0" max="360" value={gradient.angle}
            onChange={e => setGradient(g => ({ ...g, angle: Number(e.target.value) }))}
          />
          {gradient.angle}°
        </label>
      </div>

      <div className="a4">
        <div className="crown-stage" ref={stageRef}>
          {/* Fairy gradient behind photos */}
          <div className="crown-gradient" style={{ background: gradientCss }} />
          <div className="crown-mask">
            {layout.map((p, i) => (
              <img
                key={i}
                className={`photo ${selected === i ? 'photo-selected' : ''}`}
                src={p.src}
                alt=""
                draggable={false}
                onLoad={e => { imgSizes.current[p.src] = { w: e.target.naturalWidth, h: e.target.naturalHeight } }}
                onMouseDown={(e) => onMouseDown(e, i)}
                onClick={(e) => { e.stopPropagation(); handlePhotoClick(i) }}
                style={{
                  left: p.x,
                  top: p.y,
                  transform: `rotate(${p.rot}deg) scale(${p.scale})`,
                  transformOrigin: 'top left',
                  zIndex: selected === i ? 999 : i,
                  cursor: armed ? 'crosshair' : (cmdHeld && selected === i ? 'nwse-resize' : altHeld && selected === i ? 'crosshair' : 'grab'),
                }}
              />
            ))}
          </div>
          {/* Thin dark outline on top for cut guide */}
          <img className="crown-outline" src="/crown.png" alt="" draggable={false} />

          {/* Corner resize handles — shown when cmd is held on a selected photo */}
          {cmdHeld && selected !== null && layout[selected] && (() => {
            const p = layout[selected]
            const nat = imgSizes.current[p.src]
            const dh = 90 * p.scale
            const dw = nat ? (nat.w / nat.h) * 90 * p.scale : dh
            const corners = [
              { id: 'tl', ox: 0,  oy: 0  },
              { id: 'tr', ox: dw, oy: 0  },
              { id: 'bl', ox: 0,  oy: dh },
              { id: 'br', ox: dw, oy: dh },
            ]
            // rotate a point around (0,0)
            const rad = (p.rot * Math.PI) / 180
            const cos = Math.cos(rad), sin = Math.sin(rad)
            return corners.map(({ id, ox, oy }) => {
              const rx = ox * cos - oy * sin
              const ry = ox * sin + oy * cos
              return (
                <div
                  key={id}
                  className="resize-handle no-print"
                  style={{ left: p.x + rx, top: p.y + ry, zIndex: 1000 }}
                  onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); onCornerMouseDown(e, selected, id) }}
                />
              )
            })
          })()}

          {/* Floating action bar attached to selected photo */}
          {selected !== null && layout[selected] && (() => {
            const p = layout[selected]
            return (
              <div
                className="photo-actions no-print"
                style={{ left: p.x, top: p.y }}
                onMouseDown={e => e.stopPropagation()}
              >
                <button onClick={() => rotate(-15)}>↺15°</button>
                <button onClick={() => rotate(-1)}>↺1°</button>
                <button onClick={() => rotate(1)}>↻1°</button>
                <button onClick={() => rotate(15)}>↻15°</button>
                <span className="pa-sep" />
                <button onClick={() => rescale(-0.1)}>－</button>
                <span className="pa-val">{p.scale.toFixed(1)}×</span>
                <button onClick={() => rescale(0.1)}>＋</button>
                <span className="pa-sep" />
                <button onClick={() => reorder(-1)}>↓</button>
                <span className="pa-val">{selected + 1}/{layout.length}</span>
                <button onClick={() => reorder(1)}>↑</button>
                <span className="pa-sep" />
                <button className="pa-remove" onClick={removeSelected}>🗑</button>
                <button className="pa-done" onClick={() => setSelected(null)}>✕</button>
              </div>
            )
          })()}
        </div>
      </div>

      <div className="gallery no-print">
        <h3>Photos — click to arm, then click a spot on the crown to place</h3>
        <div className="gallery-grid">
          {PHOTOS.map((src) => {
            const avgScale = layout.filter(p => p.src === src).reduce((s, p, _, a) => s + p.scale / a.length, 0) || 1
            return (
            <div key={src} className="gallery-item-wrap">
              <div
                className={`gallery-item ${armed === src ? 'gallery-armed' : ''}`}
                onClick={() => setArmed(armed === src ? null : src)}
              >
                <img src={src} alt="" draggable={false} />
              </div>
              <div className="gallery-controls">
                <button onClick={(e) => { e.stopPropagation(); removeOneOf(src) }} disabled={!usageCount[src]}>−</button>
                <span className="count">{usageCount[src] ?? 0}</span>
                <button onClick={(e) => { e.stopPropagation(); addPhoto(src) }}>+</button>
              </div>
              <div className="gallery-controls">
                <button onClick={(e) => { e.stopPropagation(); rescaleAll(src, -0.1) }} disabled={!usageCount[src]}>🔻</button>
                <span className="count">{avgScale.toFixed(1)}×</span>
                <button onClick={(e) => { e.stopPropagation(); rescaleAll(src, 0.1) }} disabled={!usageCount[src]}>🔺</button>
              </div>
            </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
