// 定位点在 RenderGuiEvent.Post 绘制。把它抬到经验条前一层，避免超过 GUI 的近裁剪面。
// 参考 https://github.com/neoforged/NeoForge/blob/1.21.1/src/main/java/net/neoforged/neoforge/client/gui/GuiLayerManager.java
(() => {
  let VanillaGuiLayers = Java.loadClass('net.neoforged.neoforge.client.gui.VanillaGuiLayers')
  let EventPriority = Java.loadClass('net.neoforged.bus.api.EventPriority')
  let RenderLayerPre = Java.loadClass('net.neoforged.neoforge.client.event.RenderGuiLayerEvent$Pre')
  let RenderGuiPost = Java.loadClass('net.neoforged.neoforge.client.event.RenderGuiEvent$Post')
  let locatorZ = 0

  NativeEvents.onEvent(EventPriority.HIGHEST, RenderLayerPre, event => {
    if (VanillaGuiLayers.EXPERIENCE_BAR.equals(event.getName())) {
      locatorZ = event.getGuiGraphics().pose().last().pose().m32() + 1
    }
  })

  NativeEvents.onEvent(EventPriority.HIGHEST, RenderGuiPost, event => {
    let pose = event.getGuiGraphics().pose()
    pose.pushPose()
    pose.translate(0, 0, locatorZ - pose.last().pose().m32())
  })

  NativeEvents.onEvent(EventPriority.LOWEST, RenderGuiPost, event => {
    event.getGuiGraphics().pose().popPose()
  })
})()
