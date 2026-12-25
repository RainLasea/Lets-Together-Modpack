(() => {
  if (!Platform.isLoaded('quark')) return

  let ContainerScreen = Java.loadClass('net.minecraft.client.gui.screens.inventory.AbstractContainerScreen')
  let MiniInventoryButton = Java.loadClass('org.violetmoon.quark.content.management.client.screen.widgets.MiniInventoryButton')
  let ScreenRenderPost = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$Render$Post')
  let EventPriority = Java.loadClass('net.neoforged.bus.api.EventPriority')
  let chestTexture = ID.mc('minecraft:textures/gui/interfaces/chests/chest.png')
  let renderFailed = false

  NativeEvents.onEvent(EventPriority.LOWEST, ScreenRenderPost, event => {
    let screen = event.getScreen()
    if (renderFailed || !(screen instanceof ContainerScreen)) return
    if (!Client.getResourceManager().getResource(chestTexture).isPresent()) return

    let children = screen.children()
    let graphics = event.getGuiGraphics()
    let pose = graphics.pose()
    let raised = false
    try {
      for (let i = 0; i < children.size(); i++) {
        let button = children.get(i)
        if (!(button instanceof MiniInventoryButton) || !button.visible) continue

        if (!raised) {
          graphics.flush()
          pose.pushPose()
          raised = true
          pose.translate(0, 0, 200)
        }
        button.render(graphics, event.getMouseX(), event.getMouseY(), event.getPartialTick())
      }
      if (raised) graphics.flush()
    } catch (error) {
      renderFailed = true
    } finally {
      if (raised) pose.popPose()
    }
  })
})()
