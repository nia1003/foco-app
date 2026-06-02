import React, { useRef } from 'react'
import { useGLTF } from '@react-three/drei'

export function RacoonUpgradeModel(props: any) {
  
  const { nodes, materials } = useGLTF(require('../../assets/models/racoon_upgrade.glb')) as any
  
  return (
    <group {...props} dispose={null}>
      <mesh
        castShadow
        receiveShadow
        geometry={nodes['tripo_node_38bdadcc-e95d-4f98-8b19-a0991b68c0d2'].geometry}
        material={materials['tripo_mat_38bdadcc-e95d-4f98-8b19-a0991b68c0d2']}
      />
    </group>
  )
}