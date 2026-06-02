import React, { useRef } from 'react'
import { useGLTF } from '@react-three/drei'

export function RabbitUpgradeModel(props: any) {
  
  const { nodes, materials } = useGLTF(require('../../assets/models/rabbit_upgrade.glb')) as any
  
  return (
    <group {...props} dispose={null}>
      <mesh
        castShadow
        receiveShadow
        geometry={nodes['tripo_node_1467c396-84b7-4d1c-b060-d3a04d43eed4'].geometry}
        material={materials['tripo_mat_1467c396-84b7-4d1c-b060-d3a04d43eed4']}
      />
    </group>
  )
}