
import { useEffect, useRef, useState } from 'react'
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import NeonScene from './NeonScene'
import './App.css'

const clamp = (value, min, max) =>
  Math.max(min, Math.min(max, value))

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

const NEON_COLORS = [
  '#00eaff',
  '#ff00cc',
  '#39ff14',
  '#a855f7',
  '#ffff00',
  '#ff5733'
]

const OBJECTS = [
  { id: 'geometric', label: 'GEOMETRIC', icon: '🔷' },
  { id: 'heart', label: 'HEART', icon: '❤️' },
  { id: 'galaxy', label: 'GALAXY', icon: '🌌' },
  { id: 'saturn', label: 'SATURN', icon: '🪐' },
  { id: 'dna', label: 'DNA', icon: '🧬' }
]

function App() {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const handRef = useRef(null)
  const streamRef = useRef(null)
  const animationRef = useRef(null)

  const lastPoint = useRef(null)
  const colorRef = useRef('#00eaff')
  const modeRef = useRef('hand')
  const lastColorGesture = useRef(false)
  const drawingFrames = useRef(0)

  const export3DRef = useRef(null)

  const gestureRef = useRef({
    x: 0,
    y: 0,
    z: 0,
    scale: 1,
    rotation: 0,
    color: '#00eaff',
    active: false
  })

  const drawRef = useRef({
    active: false,
    point: null,
    color: '#00eaff',
    clearVersion: 0
  })

  const [cameraOn, setCameraOn] = useState(false)
  const [loading, setLoading] = useState(false)
  const [mode, setMode] = useState('hand')
  const [color, setColor] = useState('#00eaff')
  const [brushSize, setBrushSize] = useState(5)
  const [selectedObject, setSelectedObject] = useState('geometric')
  const [message, setMessage] = useState(
    'Select a mode and start camera'
  )

  // SYNC COLOUR
  useEffect(() => {
    colorRef.current = color
    drawRef.current.color = color
    gestureRef.current.color = color
  }, [color])

  // MODE SWITCHING
  function changeMode(nextMode) {
    modeRef.current = nextMode
    setMode(nextMode)

    lastPoint.current = null
    lastColorGesture.current = false
    drawingFrames.current = 0

    // Stop all previous drawing
    drawRef.current.active = false
    drawRef.current.point = null

    // Clear old 3D strokes
    drawRef.current.clearVersion += 1

    gestureRef.current.active = false

    if (nextMode === 'hand') {
      setMessage('Hand Tracking Mode selected')
    } else {
      setMessage('3D Universe Mode selected')
    }
  }

  // SELECT 3D OBJECT
  function changeObject(objectId) {
    setSelectedObject(objectId)

    const selected = OBJECTS.find(
      item => item.id === objectId
    )

    setMessage(`${selected?.label || '3D'} HOLOGRAM SELECTED ✨`)

    gestureRef.current.x = 0
    gestureRef.current.y = 0
    gestureRef.current.z = 0
    gestureRef.current.scale = 1
    gestureRef.current.active = false

    drawRef.current.active = false
    drawRef.current.point = null
    drawRef.current.clearVersion += 1

    lastPoint.current = null
    drawingFrames.current = 0
  }

  // START CAMERA
  async function startCamera() {
    if (cameraOn || loading) return

    try {
      setLoading(true)
      setMessage('Loading hand tracking...')

      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
      )

      handRef.current = await HandLandmarker.createFromOptions(
        vision,
        {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU'
          },
          runningMode: 'VIDEO',
          numHands: 1
        }
      )

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      })

      streamRef.current = stream

      if (!videoRef.current) {
        throw new Error('Camera preview is not available')
      }

      videoRef.current.srcObject = stream
      await videoRef.current.play()

      const canvas = canvasRef.current

      if (canvas) {
        canvas.width = videoRef.current.videoWidth
        canvas.height = videoRef.current.videoHeight
      }

      setCameraOn(true)
      setLoading(false)

      setMessage(
        modeRef.current === 'hand'
          ? 'Hand Tracking Mode Active'
          : '3D Universe Mode Active'
      )

      detectHands()
    } catch (error) {
      console.error('Camera error:', error)

      streamRef.current?.getTracks().forEach(track => track.stop())
      streamRef.current = null

      handRef.current?.close()
      handRef.current = null

      setLoading(false)
      setMessage('Camera error: Allow camera access and try again')
    }
  }

  // HAND DETECTION
  function detectHands() {
    const video = videoRef.current
    const canvas = canvasRef.current

    if (!video || !canvas) return

    const ctx = canvas.getContext('2d')
    let lastVideoTime = -1

    function drawFrame() {
      if (!video || video.readyState < 2 || !handRef.current) {
        animationRef.current = requestAnimationFrame(drawFrame)
        return
      }

      if (video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime

        const result = handRef.current.detectForVideo(
          video,
          performance.now()
        )

        if (result.landmarks?.length > 0) {
          const landmarks = result.landmarks[0]

          // PALM CENTER
          const palmPoints = [
            landmarks[0],
            landmarks[5],
            landmarks[9],
            landmarks[13],
            landmarks[17]
          ]

          const palmX =
            palmPoints.reduce((sum, p) => sum + p.x, 0) /
            palmPoints.length

          const palmY =
            palmPoints.reduce((sum, p) => sum + p.y, 0) /
            palmPoints.length

          // APPROXIMATE DEPTH
          const palmSize = distance(
            landmarks[0],
            landmarks[9]
          )

          const depth = clamp(
            (palmSize - 0.16) * 12,
            -1.5,
            1.5
          )

          // HAND ROTATION
          const rotation = clamp(
            Math.atan2(
              landmarks[9].y - landmarks[0].y,
              landmarks[9].x - landmarks[0].x
            ) - Math.PI / 2,
            -1.2,
            1.2
          )

          // PINCH SCALE
          const pinchDistance = distance(
            landmarks[4],
            landmarks[8]
          )

          const pinchScale = clamp(
            0.7 + pinchDistance * 5,
            0.7,
            1.7
          )

          // FINGER GESTURES

          const indexUp =
            landmarks[8].y < landmarks[6].y - 0.08

          const middleDown =
            landmarks[12].y > landmarks[10].y + 0.05

          const ringDown =
            landmarks[16].y > landmarks[14].y + 0.05

          const pinkyDown =
            landmarks[20].y > landmarks[18].y + 0.05

          const middleUp =
            landmarks[12].y < landmarks[10].y - 0.05

          const ringUp =
            landmarks[16].y < landmarks[14].y - 0.05

          const pinkyUp =
            landmarks[20].y < landmarks[18].y - 0.05

          // INDEX FINGER DRAWING GESTURE
          const rawDrawing =
            indexUp &&
            middleDown &&
            ringDown &&
            pinkyDown

          // REQUIRE 4 CONTINUOUS FRAMES
          drawingFrames.current = rawDrawing
            ? Math.min(drawingFrames.current + 1, 4)
            : 0

          const drawing = drawingFrames.current >= 4

          // OPEN PALM COLOUR GESTURE
          const colorGesture =
            indexUp &&
            middleUp &&
            ringUp &&
            pinkyUp

          // HAND TRACKING MODE - 2D DRAWING ALLOWED
          if (modeRef.current === 'hand') {
            gestureRef.current.active = false

            drawRef.current.active = false
            drawRef.current.point = null

            lastColorGesture.current = false

            if (drawing) {
              const x = (1 - landmarks[8].x) * canvas.width
              const y = landmarks[8].y * canvas.height

              ctx.save()
              ctx.strokeStyle = colorRef.current
              ctx.lineWidth = brushSize
              ctx.lineCap = 'round'
              ctx.lineJoin = 'round'
              ctx.shadowColor = colorRef.current
              ctx.shadowBlur = 25

              if (lastPoint.current) {
                ctx.beginPath()
                ctx.moveTo(
                  lastPoint.current.x,
                  lastPoint.current.y
                )
                ctx.lineTo(x, y)
                ctx.stroke()
              }

              ctx.restore()

              lastPoint.current = { x, y }
              setMessage('2D Air Drawing Active ✨')
            } else {
              lastPoint.current = null
              setMessage('Hand Tracking Mode Active')
            }
          }

          // 3D UNIVERSE MODE - NO DRAWING
          else {
            lastPoint.current = null
            drawingFrames.current = 0

            // CHANGE COLOUR ONCE PER OPEN PALM
            if (colorGesture && !lastColorGesture.current) {
              const currentIndex = NEON_COLORS.indexOf(
                colorRef.current
              )

              const nextIndex =
                (currentIndex + 1) % NEON_COLORS.length

              const nextColor = NEON_COLORS[nextIndex]

              colorRef.current = nextColor
              drawRef.current.color = nextColor
              gestureRef.current.color = nextColor

              setColor(nextColor)
              setMessage('Hologram Colour Changed! ✨')
            }

            lastColorGesture.current = colorGesture

            // MOVE AND CONTROL HOLOGRAM
            gestureRef.current.x = (0.5 - palmX) * 7
            gestureRef.current.y = (0.5 - palmY) * 5
            gestureRef.current.z = depth
            gestureRef.current.scale = pinchScale
            gestureRef.current.rotation = rotation
            gestureRef.current.active = true

            // COMPLETELY DISABLE 3D AIR DRAWING
            drawRef.current.active = false
            drawRef.current.point = null
            drawRef.current.color = colorRef.current

            if (!colorGesture) {
              setMessage('3D Hologram Control Active')
            }
          }
        } else {
          // HAND NOT DETECTED
          gestureRef.current.active = false

          drawRef.current.active = false
          drawRef.current.point = null

          lastPoint.current = null
          lastColorGesture.current = false
          drawingFrames.current = 0

          setMessage('Show your hand to the camera')
        }
      }

      animationRef.current = requestAnimationFrame(drawFrame)
    }

    drawFrame()
  }

  // CLEAR ART
  function clearCanvas() {
    const canvas = canvasRef.current

    if (canvas) {
      const ctx = canvas.getContext('2d')
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }

    lastPoint.current = null
    drawingFrames.current = 0

    drawRef.current.active = false
    drawRef.current.point = null
    drawRef.current.clearVersion += 1
  }

  // SAVE 2D ART
  function saveDrawing() {
    const canvas = canvasRef.current

    if (!canvas) return

    const link = document.createElement('a')
    link.download = 'neonverse-2d-art.png'
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  // SAVE 3D ART
  function save3DArt() {
    if (export3DRef.current) {
      export3DRef.current()
    } else {
      alert('3D scene is still loading. Please try again.')
    }
  }

  // STOP CAMERA
  function stopCamera() {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current)
      animationRef.current = null
    }

    streamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null

    handRef.current?.close()
    handRef.current = null

    gestureRef.current.active = false

    drawRef.current.active = false
    drawRef.current.point = null
    drawRef.current.clearVersion += 1

    lastPoint.current = null
    lastColorGesture.current = false
    drawingFrames.current = 0

    if (videoRef.current) {
      videoRef.current.srcObject = null
    }

    setCameraOn(false)
    setMessage('Camera stopped')
  }

  // CLEANUP
  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }

      streamRef.current?.getTracks().forEach(track => track.stop())
      handRef.current?.close()
    }
  }, [])

  return (
    <main className="app">

      {/* HEADER */}
      <header className="header">
        <h1>NEON<span>VERSE</span></h1>
        <p>AI POWERED GESTURE ART STUDIO</p>
        <div className="header-line"></div>
      </header>

      {/* MODE SELECTOR */}
      <section className="mode-selector">
        <h2>SELECT YOUR MODE</h2>

        <div className="actions">
          <button
            className={mode === 'hand' ? 'mode-active' : ''}
            onClick={() => changeMode('hand')}
          >
            HAND TRACKING
          </button>

          <button
            className={mode === '3d' ? 'mode-active' : ''}
            onClick={() => changeMode('3d')}
          >
            3D UNIVERSE
          </button>
        </div>

        <p className="status">
          Current Mode: {mode === 'hand' ? 'HAND TRACKING' : '3D UNIVERSE'}
        </p>
      </section>

      <div className="studio-layout">

        {/* HAND TRACKING MODE */}
        <section
          className="workspace"
          style={{ display: mode === 'hand' ? 'block' : 'none' }}
        >
          <div className="section-heading">
            <span className="live-dot"></span>
            <h2>HAND TRACKING</h2>
          </div>

          <div className="canvas-area">
            <video
              ref={mode === 'hand' ? videoRef : null}
              className="camera-video"
              autoPlay
              playsInline
              muted
            />

            <canvas
              ref={canvasRef}
              className="drawing-canvas"
            />

            {!cameraOn && (
              <div className="welcome">
                <div className="camera-icon">✦</div>
                <h2>HAND TRACKING</h2>
                <p>Move your index finger to draw</p>
              </div>
            )}
          </div>

          <p className="status">{message}</p>

          <div className="controls">
            <div className="control-title">NEON COLORS</div>

            <div className="colors">
              {NEON_COLORS.map(c => (
                <button
                  key={c}
                  className={`color-button ${color === c ? 'selected' : ''}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setColor(c)}
                  aria-label={`Select ${c}`}
                />
              ))}
            </div>

            <label className="brush-control">
              Brush Size: {brushSize}
              <input
                type="range"
                min="2"
                max="15"
                value={brushSize}
                onChange={e => setBrushSize(Number(e.target.value))}
              />
            </label>

            <div className="actions">
              {!cameraOn ? (
                <button onClick={startCamera} disabled={loading}>
                  {loading ? 'LOADING...' : 'START CAMERA'}
                </button>
              ) : (
                <button onClick={stopCamera}>STOP CAMERA</button>
              )}

              <button onClick={clearCanvas}>CLEAR</button>
              <button onClick={saveDrawing}>SAVE 2D ART</button>
            </div>
          </div>
        </section>

        {/* 3D UNIVERSE MODE */}
        <section
          className="three-d-section"
          style={{ display: mode === '3d' ? 'grid' : 'none' }}
        >
          <div className="section-heading">
            <span className="live-dot"></span>
            <h2>3D UNIVERSE</h2>
          </div>

          <div className="canvas-area camera-preview">
            <video
              ref={mode === '3d' ? videoRef : null}
              className="camera-video"
              autoPlay
              playsInline
              muted
            />

            {!cameraOn && (
              <div className="welcome camera-overlay">
                <div className="camera-icon">✦</div>
                <h2>3D GESTURE CONTROL</h2>
                <p>Start camera to control the hologram</p>
              </div>
            )}
          </div>

          <div className="neon-scene">
            <NeonScene
              controlRef={gestureRef}
              drawRef={drawRef}
              selectedObject={selectedObject}
              onExportReady={(exportFunction) => {
                export3DRef.current = exportFunction
              }}
            />
          </div>

          <p className="status">{message}</p>

          {/* 3D OBJECT SELECTOR */}
          <div className="controls">
            <div className="control-title">SELECT 3D HOLOGRAM</div>

            <div className="object-selector">
              {OBJECTS.map(object => (
                <button
                  key={object.id}
                  className={`object-button ${
                    selectedObject === object.id ? 'object-active' : ''
                  }`}
                  onClick={() => changeObject(object.id)}
                >
                  <span>{object.icon}</span>
                  {object.label}
                </button>
              ))}
            </div>
          </div>

          {/* NEON COLORS */}
          <div className="controls">
            <div className="control-title">NEON COLORS</div>

            <div className="colors">
              {NEON_COLORS.map(c => (
                <button
                  key={c}
                  className={`color-button ${color === c ? 'selected' : ''}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setColor(c)}
                  aria-label={`Select ${c}`}
                />
              ))}
            </div>

            <div className="actions">
              {!cameraOn ? (
                <button onClick={startCamera} disabled={loading}>
                  {loading ? 'LOADING...' : 'START CAMERA'}
                </button>
              ) : (
                <button onClick={stopCamera}>STOP CAMERA</button>
              )}

              <button onClick={clearCanvas}>CLEAR 3D ART</button>

              <button onClick={save3DArt}>
                SAVE 3D ART
              </button>
            </div>
          </div>

          {/* GESTURE INFORMATION */}
          <div className="gesture-info">
            <div>
              <span>01</span>
              <p>PALM MOVEMENT</p>
            </div>

            <div>
              <span>02</span>
              <p>PINCH TO SCALE</p>
            </div>

            <div>
              <span>03</span>
              <p>3D AIR DRAWING DISABLED</p>
            </div>

            <div>
              <span>04</span>
              <p>OPEN PALM TO CHANGE COLOUR</p>
            </div>
          </div>
        </section>

      </div>

      <footer className="footer">
        NEONVERSE <span>•</span> CREATE BEYOND LIMITS
      </footer>

    </main>
  )
}

export default App

