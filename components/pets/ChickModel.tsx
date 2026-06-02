import React, { useRef } from 'react'
import { useGLTF } from '@react-three/drei'

export function ChickModel(props: any) {
  

  const { nodes, materials } = useGLTF(require('../../assets/models/chick.glb')) as any
  
  return (
    <group {...props} dispose={null}>
      <mesh
        castShadow
        receiveShadow
        geometry={nodes['tripo_node_8d64f50d-a773-47ce-899d-7a68a6b424ba'].geometry}
        material={materials['tripo_material_8d64f50d-a773-47ce-899d-7a68a6b424ba']}
      />
    </group>
  )
}