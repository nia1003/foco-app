import React, { useRef } from 'react'
import { useGLTF } from '@react-three/drei'

export function CatUpgradeModel(props: any) {
  
  const { nodes, materials } = useGLTF(require('../../assets/models/cat_upgrade.glb')) as any
  
  return (
    <group {...props} dispose={null}>
      <mesh
        castShadow
        receiveShadow
        geometry={nodes['tripo_node_ea2d2a02-4c0f-468a-ac5b-e247817bfc11'].geometry}
        material={materials['tripo_mat_ea2d2a02-4c0f-468a-ac5b-e247817bfc11']}
      />
    </group>
  )
}