import React, { useRef } from 'react'
import { useGLTF } from '@react-three/drei'

export function CatModel(props: any) {
  
  const { nodes, materials } = useGLTF(require('../../assets/models/cat.glb')) as any
  return (
    <group {...props} dispose={null}>
      <mesh
        castShadow
        receiveShadow
        geometry={nodes['tripo_node_34eb7519-370e-4488-b113-d034bc0da2dc'].geometry}
        material={materials['tripo_material_34eb7519-370e-4488-b113-d034bc0da2dc']}
      />
    </group>
  )
}