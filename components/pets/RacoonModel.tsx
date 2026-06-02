import React, { useRef } from 'react'
import { useGLTF } from '@react-three/drei'

export function RacoonModel(props: any) {
  
  const { nodes, materials } = useGLTF(require('../../assets/models/racoon.glb')) as any
  
  return (
    <group {...props} dispose={null}>
      <mesh
        castShadow
        receiveShadow
        geometry={nodes['tripo_node_d6c8f8c7-0c08-4116-9e04-91d61ed22afe'].geometry}
        material={materials['tripo_mat_d6c8f8c7-0c08-4116-9e04-91d61ed22afe']}
      />
    </group>
  )
}