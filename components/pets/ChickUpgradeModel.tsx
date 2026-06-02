import React, { useRef } from 'react'
import { useGLTF } from '@react-three/drei'

export function ChickUpgradeModel(props: any) {
  
  const { nodes, materials } = useGLTF(require('../../assets/models/chick_upgrade.glb')) as any
  
  return (
    <group {...props} dispose={null}>
      <mesh
        castShadow
        receiveShadow
        geometry={nodes['tripo_node_a9647249-a5d7-4911-a462-97272243d9b3'].geometry}
        material={materials['tripo_mat_a9647249-a5d7-4911-a462-97272243d9b3']}
      />
    </group>
  )
}