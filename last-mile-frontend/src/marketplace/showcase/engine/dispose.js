// Liberation complete des ressources GPU d'un graphe de scene : geometries, materiaux (y compris
// ShaderMaterial) et toutes leurs textures. Retourne le nombre d'objets liberes (controle en developpement).

const disposeMaterial = (material, counts, seenTextures) => {
  for (const value of Object.values(material)) {
    if (value && value.isTexture && !seenTextures.has(value)) {
      seenTextures.add(value)
      value.dispose()
      counts.textures += 1
    }
  }
  // Textures passees en uniformes de shader
  if (material.uniforms) {
    for (const uniform of Object.values(material.uniforms)) {
      const texture = uniform?.value
      if (texture && texture.isTexture && !seenTextures.has(texture)) {
        seenTextures.add(texture)
        texture.dispose()
        counts.textures += 1
      }
    }
  }
  material.dispose()
  counts.materials += 1
}

export function disposeObject3D(root) {
  const counts = { geometries: 0, materials: 0, textures: 0 }
  const seenGeometries = new Set()
  const seenMaterials = new Set()
  const seenTextures = new Set()

  root.traverse((object) => {
    if (object.geometry && !seenGeometries.has(object.geometry)) {
      seenGeometries.add(object.geometry)
      object.geometry.dispose()
      counts.geometries += 1
    }
    const materials = Array.isArray(object.material) ? object.material : object.material ? [object.material] : []
    for (const material of materials) {
      if (!seenMaterials.has(material)) {
        seenMaterials.add(material)
        disposeMaterial(material, counts, seenTextures)
      }
    }
  })
  return counts
}
