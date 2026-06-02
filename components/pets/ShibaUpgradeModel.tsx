import React, { useRef } from 'react'
import { useGLTF } from '@react-three/drei'

export function ShibaUpgradeModel(props: any) {
  
  const { nodes, materials } = useGLTF(require('../../assets/models/shiba_upgrade.glb')) as any
  
  return (
    <group {...props} dispose={null}>
      <mesh
        castShadow
        receiveShadow
        geometry={nodes['tripo_node_bd245a6d-e436-4207-b917-40e7bc46662d'].geometry}
        material={materials['tripo_mat_bd245a6d-e436-4207-b917-40e7bc46662d']}
      />
    </group>
  )
}