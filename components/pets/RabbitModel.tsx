import React, { useRef } from 'react'
import { useGLTF } from '@react-three/drei'

export function RabbitModel(props: any) {
  
  const { nodes, materials } = useGLTF(require('../../assets/models/rabbit.glb')) as any
  
  return (
    <group {...props} dispose={null}>
      <mesh
        castShadow
        receiveShadow
        geometry={nodes['tripo_node_c66ea9fd-3976-427c-bf3b-f290303dad67'].geometry}
        material={materials['tripo_mat_c66ea9fd-3976-427c-bf3b-f290303dad67']}
      />
    </group>
  )
}