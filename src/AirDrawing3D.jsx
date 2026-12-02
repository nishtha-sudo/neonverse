
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

export default function AirDrawing3D({ drawRef }) {
  const groupRef = useRef()
  const activePoints = useRef([])
  const lastPoint = useRef(null)
  const clearVersion = useRef(0)

  useFrame(() => {
    const group = groupRef.current
    const data = drawRef?.current

    if (!group || !data) return

    if (data.clearVersion !== clearVersion.current) {
      group.clear()
      activePoints.current = []
      lastPoint.current = null
      clearVersion.current = data.clearVersion
    }

    if (data.active && data.point) {
      const point = new THREE.Vector3(
        data.point.x,
        data.point.y,
        data.point.z
      )

      if (
        !lastPoint.current ||
        lastPoint.current.distanceTo(point) > 0.025
      ) {
        activePoints.current.push(point.clone())
        lastPoint.current = point.clone()
      }
    } else if (activePoints.current.length > 1) {
      const curve = new THREE.CatmullRomCurve3(
        activePoints.current
      )

      const geometry = new THREE.TubeGeometry(
        curve,
        Math.max(activePoints.current.length * 2, 20),
        0.025,
        8,
        false
      )

      const material = new THREE.MeshStandardMaterial({
        color: data.color || '#00eaff',
        emissive: data.color || '#00eaff',
        emissiveIntensity: 2,
        metalness: 0.2,
        roughness: 0.25
      })

      const stroke = new THREE.Mesh(geometry, material)
      group.add(stroke)

      activePoints.current = []
      lastPoint.current = null
    } else {
      activePoints.current = []
      lastPoint.current = null
    }
  })

  return <group ref={groupRef} />
}
