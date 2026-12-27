(() => {
  let Foreground = Java.loadClass('net.neoforged.neoforge.client.event.ContainerScreenEvent$Render$Foreground')
  let RenderType = Java.loadClass('net.minecraft.client.renderer.RenderType')
  let Inventory = Java.loadClass('net.minecraft.world.entity.player.Inventory')
  let fill = 'fill(net.minecraft.client.renderer.RenderType,int,int,int,int,int)'

  // Immersive Interfaces 把箱子等容器的底图放在标题字形里。标题晚于物品绘制，
  // 原版 guiOverlay 不写深度，底图会盖住物品模型轮廓外的耐久条。
  let backgrounds = /[\uec01-\uec05\uec08-\uec09\uec10-\uec19\uec20\uec41\uec42]/
  NativeEvents.onEvent(Foreground, event => {
    let screen = event.getContainerScreen()
    if (!backgrounds.test(String(screen.getTitle().getString()))) return

    // 此时坐标原点仍在容器左上角，拖动物品和提示框尚未绘制。
    let graphics = event.getGuiGraphics()
    let overlay = RenderType.guiOverlay()
    for (let slot of screen.getMenu().slots) {
      if (slot.container instanceof Inventory || !slot.isActive() || !slot.hasItem()) continue
      let stack = slot.getItem()
      if (!stack.isBarVisible()) continue
      let x = slot.x + 2, y = slot.y + 13
      graphics[fill](overlay, x, y, x + 13, y + 2, -16777216)
      graphics[fill](overlay, x, y, x + stack.getBarWidth(), y + 1, stack.getBarColor() | -16777216)
    }
  })
})()
