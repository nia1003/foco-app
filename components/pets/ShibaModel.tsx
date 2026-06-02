import React, { useRef } from 'react'
import { useGLTF } from '@react-three/drei'

export function ShibaModel(props: any) {
  
  const { nodes, materials } = useGLTF(require('../../assets/models/shiba.glb')) as any
  
  return (
    <group {...props} dispose={null}>
      <mesh
        castShadow
        receiveShadow
        geometry={nodes['tripo_node_fb40f102-ce8e-470b-a6d0-be1cd1684c9b'].geometry}
        material={materials['tripo_material_fb40f102-ce8e-470b-a6d0-be1cd1684c9b']}
      />
    </group>
  )
}