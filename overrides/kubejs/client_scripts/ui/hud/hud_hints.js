// (() => {
//   let RenderGuiPost = Java.loadClass('net.neoforged.neoforge.client.event.RenderGuiEvent$Post')
//   let drawIcon = 'blit(net.minecraft.resources.ResourceLocation,int,int,float,float,int,int,int,int)'
//   let drawKey = 'drawCenteredString(net.minecraft.client.gui.Font,net.minecraft.network.chat.Component,int,int,int)'

//   let iconSize = 20
//   let keyOffset = iconSize - 4
//   let margin = 8
//   let gap = 4
//   let hasWorldMap = Platform.isLoaded('xaeroworldmap')
//   let texturePath = 'letstogether:textures/gui/sprites/hud/'
//   let mapIcon = ID.mc(texturePath + 'map.png')
//   let inventoryIcon = ID.mc(texturePath + 'inventory.png')
//   let attackIcon = ID.mc(texturePath + 'attack.png')
//   let useIcon = ID.mc(texturePath + 'use.png')

//   function drawHint(graphics, resources, font, key, icon, x, y) {
//     if (icon === mapIcon || resources.getResource(icon).isPresent()) {
//       graphics[drawIcon](icon, x - iconSize / 2, y, 0, 0, iconSize, iconSize, iconSize, iconSize)
//     }
//     graphics[drawKey](font, key, x, y + keyOffset, -1)
//   }

//   NativeEvents.onEvent(RenderGuiPost, event => {
//     let options = Client.options
//     let player = Client.player
//     if (player === null || Client.level === null || player.isSpectator() || options.hideGui) return
//     if (Client.screen !== null || Client.getOverlay() !== null) return

//     let graphics = event.getGuiGraphics()
//     let resources = Client.getResourceManager()
//     let font = Client.font
//     let mapKey = hasWorldMap ? Text.keybind('gui.xaero_open_map') : null
//     let inventoryKey = options.keyInventory.getTranslatedKeyMessage()
//     let attackKey = options.keyAttack.getTranslatedKeyMessage()
//     let useKey = options.keyUse.getTranslatedKeyMessage()

//     let rightWidth = Math.max(iconSize, font.width(inventoryKey), font.width(useKey))
//     let leftWidth = Math.max(iconSize, font.width(attackKey), mapKey === null ? 0 : font.width(mapKey))
//     let rightEdge = graphics.guiWidth() - margin
//     let rightX = rightEdge - Math.ceil(rightWidth / 2)
//     let leftX = rightEdge - rightWidth - gap - Math.ceil(leftWidth / 2)
//     let rowHeight = keyOffset + font.lineHeight
//     let bottomY = graphics.guiHeight() - margin - rowHeight
//     let topY = bottomY - gap - rowHeight

//     drawHint(graphics, resources, font, inventoryKey, inventoryIcon, rightX, topY)
//     if (mapKey !== null) drawHint(graphics, resources, font, mapKey, mapIcon, leftX, topY)
//     drawHint(graphics, resources, font, useKey, useIcon, rightX, bottomY)
//     drawHint(graphics, resources, font, attackKey, attackIcon, leftX, bottomY)
//     graphics.flush()
//   })
// })()
