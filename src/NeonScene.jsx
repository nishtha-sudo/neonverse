
import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import {
  OrbitControls,
  Stars,
  Grid,
  Float,
  Sparkles
} from '@react-three/drei'
import * as THREE from 'three'
import AirDrawing3D from './AirDrawing3D'

// HEART SHAPE
function HeartModel({ color }) {
  const shape = new THREE.Shape()

  shape.moveTo(0, -0.8)
  shape.bezierCurveTo(-1.8, 0.3, -1.1, 1.5, 0, 0.8)
  shape.bezierCurveTo(1.1, 1.5, 1.8, 0.3, 0, -0.8)

  return (
    <mesh rotation={[0, 0, 0]}>
      <extrudeGeometry
        args={[
          shape,
          {
            depth: 0.25,
            bevelEnabled: true,
            bevelSegments: 4,
            steps: 2,
            bevelSize: 0.08,
            bevelThickness: 0.08
          }
        ]}
      />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={2}
        wireframe
      />
    </mesh>
  )
}

// SATURN MODEL
function SaturnModel({ color }) {
  return (
    <group>
      <mesh>
        <sphereGeometry args={[1, 32, 32]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.5}
          wireframe
        />
      </mesh>

      <mesh rotation={[1.1, 0.2, 0.3]}>
        <torusGeometry args={[1.6, 0.12, 8, 100]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={2}
          wireframe
        />
      </mesh>

      <mesh rotation={[1.1, 0.2, 0.3]}>
        <torusGeometry args={[1.9, 0.04, 8, 100]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  )
}

// GALAXY MODEL
function GalaxyModel({ color }) {
  const points = useRef()

  useFrame((state, delta) => {
    if (points.current) {
      points.current.rotation.y += delta * 0.25
    }
  })

  const positions = []
  const arms = 4
  const count = 1200

  for (let i = 0; i < count; i++) {
    const arm = i % arms
    const radius = Math.random() * 2.2
    const angle =
      (arm / arms) * Math.PI * 2 + radius * 2.5

    positions.push(
      Math.cos(angle) * radius,
      (Math.random() - 0.5) * 0.25,
      Math.sin(angle) * radius
    )
  }

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={positions.length / 3}
          array={new Float32Array(positions)}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        color={color}
        size={0.035}
        sizeAttenuation
        transparent
        opacity={0.95}
      />
    </points>
  )
}

// DNA MODEL
function DNAModel({ color }) {
  const group = useRef()

  useFrame((state, delta) => {
    if (group.current) {
      group.current.rotation.y += delta * 0.4
    }
  })

  const count = 24

  return (
    <group ref={group}>
      {Array.from({ length: count }).map((_, i) => {
        const angle = (i / count) * Math.PI * 4
        const y = (i / count - 0.5) * 3

        const x1 = Math.cos(angle) * 0.65
        const z1 = Math.sin(angle) * 0.65

        const x2 = -x1
        const z2 = -z1

        return (
          <group key={i}>
            <mesh position={[x1, y, z1]}>
              <sphereGeometry args={[0.09, 12, 12]} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={2}
              />
            </mesh>

            <mesh position={[x2, y, z2]}>
              <sphereGeometry args={[0.09, 12, 12]} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={2}
              />
            </mesh>

            <mesh
              position={[0, y, 0]}
              rotation={[
                0,
                0,
                Math.atan2(z2 - z1, x2 - x1)
              ]}
            >
              <cylinderGeometry args={[0.025, 0.025, 1.3, 8]} />
              <meshBasicMaterial color={color} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

// ORIGINAL GEOMETRIC HOLOGRAM
function GeometricModel({ color, materials }) {
  return (
    <>
      <mesh>
        <torusKnotGeometry args={[0.8, 0.22, 150, 20]} />
        <meshStandardMaterial
          ref={materials.torus}
          color={color}
          emissive={color}
          emissiveIntensity={2}
          wireframe
        />
      </mesh>

      <mesh rotation={[0.5, 0.5, 0]}>
        <icosahedronGeometry args={[1.15, 1]} />
        <meshStandardMaterial
          ref={materials.ico}
          color={color}
          emissive={color}
          emissiveIntensity={1.5}
          wireframe
        />
      </mesh>

      <mesh>
        <sphereGeometry args={[1.3, 24, 24]} />
        <meshBasicMaterial
          ref={materials.sphere}
          color={color}
          wireframe
          transparent
          opacity={0.25}
        />
      </mesh>
    </>
  )
}

// MAIN HOLOGRAM
function HolographicObject({ controlRef, selectedObject }) {
  const groupRef = useRef()
  const torusMaterial = useRef()
  const icoMaterial = useRef()
  const sphereMaterial = useRef()

  useFrame((state, delta) => {
    if (!groupRef.current) return

    const group = groupRef.current
    const data = controlRef.current
    const smooth = 1 - Math.exp(-delta * 7)
    const activeColor = data.color || '#00eaff'

    if (torusMaterial.current) {
      torusMaterial.current.color.set(activeColor)
      torusMaterial.current.emissive.set(activeColor)
    }

    if (icoMaterial.current) {
      icoMaterial.current.color.set(activeColor)
      icoMaterial.current.emissive.set(activeColor)
    }

    if (sphereMaterial.current) {
      sphereMaterial.current.color.set(activeColor)
    }

    if (data.active) {
      group.position.x = THREE.MathUtils.lerp(
        group.position.x, data.x, smooth
      )

      group.position.y = THREE.MathUtils.lerp(
        group.position.y, data.y, smooth
      )

      group.position.z = THREE.MathUtils.lerp(
        group.position.z, data.z, smooth
      )

      group.scale.setScalar(
        THREE.MathUtils.lerp(
          group.scale.x, data.scale, smooth
        )
      )

      group.rotation.z = THREE.MathUtils.lerp(
        group.rotation.z, data.rotation, smooth
      )
    } else {
      group.rotation.y += delta * 0.3

      group.position.x = THREE.MathUtils.lerp(
        group.position.x, 0, smooth
      )

      group.position.y = THREE.MathUtils.lerp(
        group.position.y, 0, smooth
      )

      group.position.z = THREE.MathUtils.lerp(
        group.position.z, 0, smooth
      )

      group.scale.setScalar(
        THREE.MathUtils.lerp(group.scale.x, 1, smooth)
      )
    }
  })

  const color = controlRef.current.color || '#00eaff'

  return (
    <group ref={groupRef}>
      <Float
        speed={2}
        rotationIntensity={0.5}
        floatIntensity={0.5}
      >
        {selectedObject === 'heart' && (
          <HeartModel color={color} />
        )}

        {selectedObject === 'saturn' && (
          <SaturnModel color={color} />
        )}

        {selectedObject === 'galaxy' && (
          <GalaxyModel color={color} />
        )}

        {selectedObject === 'dna' && (
          <DNAModel color={color} />
        )}

        {selectedObject === 'geometric' && (
          <GeometricModel
            color={color}
            materials={{
              torus: torusMaterial,
              ico: icoMaterial,
              sphere: sphereMaterial
            }}
          />
        )}
      </Float>
    </group>
  )
}

export default function NeonScene({
  controlRef,
  drawRef,
  onExportReady,
  selectedObject = 'geometric'
}) {
  return (
    <Canvas
      camera={{ position: [0, 0, 9], fov: 50 }}
      gl={{
        preserveDrawingBuffer: true,
        antialias: true
      }}
      onCreated={({ gl }) => {
        if (onExportReady) {
          onExportReady(() => {
            const link = document.createElement('a')
            link.download = 'neonverse-3d-art.png'
            link.href = gl.domElement.toDataURL('image/png')
            link.click()
          })
        }
      }}
    >
      <color attach="background" args={['#050510']} />

      <ambientLight intensity={1.5} />

      <pointLight
        position={[5, 5, 5]}
        intensity={2}
        color="#00eaff"
      />

      <pointLight
        position={[-5, -5, 2]}
        intensity={2}
        color="#ff00cc"
      />

      <Stars
        radius={100}
        depth={50}
        count={2000}
        factor={4}
        saturation={0}
        fade
        speed={1}
      />

      <Grid
        position={[0, -3, 0]}
        args={[20, 20]}
        cellSize={1}
        cellThickness={0.5}
        cellColor="#17445a"
        sectionSize={5}
        sectionThickness={1}
        sectionColor="#00eaff"
        fadeDistance={25}
        infiniteGrid
      />

      <Sparkles
        count={100}
        scale={12}
        size={3}
        speed={0.4}
        color="#00eaff"
      />

      <HolographicObject
        controlRef={controlRef}
        selectedObject={selectedObject}
      />

      <AirDrawing3D drawRef={drawRef} />

      <OrbitControls
        enablePan={false}
        minDistance={5}
        maxDistance={15}
      />
    </Canvas>
  )
}
