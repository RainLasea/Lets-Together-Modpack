// These overrides take priority over installed resource packs and their filters.
ClientEvents.generateAssets('last', event => {
  let FileUtils = Java.loadClass('org.apache.commons.io.FileUtils')
  let resources = [
    'sanity_renewed:shaders/core/sanity_flame.json',
    'sanity_renewed:shaders/core/sanity_flame.vsh',
    'sanity_renewed:shaders/core/sanity_flame.fsh',
    'minecraft:shaders/core/position_tex.json',
    'minecraft:shaders/core/position_tex_old.fsh',
    'minecraft:shaders/core/position_tex_old.vsh',
    'minecraft:shaders/include/interfaces.glsl',
    'minecraft:shaders/core/position_tex_color.fsh',
    'farmersdelight:lang/zh_cn.json',
    'ribbits:lang/zh_cn.json'
  ]
  for (let id of resources) {
    // JsonIO parses JSON, so read shader source as plain UTF-8.
    let file = 'kubejs/assets/' + id.replace(':', '/')
    event.text(ID.mc(id), FileUtils['readFileToString(java.io.File,java.lang.String)'](file, 'UTF-8'))
  }
})
