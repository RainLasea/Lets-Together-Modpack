(() => {
  if (!Platform.isLoaded('farmersdelight')) return
  let PotScreen = Java.loadClass('vectorwing.farmersdelight.client.gui.CookingPotScreen')
  let Press = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$MouseButtonPressed$Pre')
  let Render = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$Render$Post')
  let Foreground = Java.loadClass('net.neoforged.neoforge.client.event.ContainerScreenEvent$Render$Foreground')
  let RenderSystem = Java.loadClass('com.mojang.blaze3d.systems.RenderSystem')
  let GlStateBackup = Java.loadClass('net.neoforged.neoforge.client.GlStateBackup')
  let CompoundTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
  let channel = 'letstogether:cooking_pot'
  let texture = ID.mc('farmersdelight:textures/gui/cooking_pot.png')
  let glState = new GlStateBackup()
  let readyMenu = -1

  // 预览使用展开后的所有食材格，包含界面中合并显示的重复份量。
  function preview(output, inputs) {
    if (!Client.level) return output
    return global.letstogetherCookedMeal(output, inputs, inputs.length, Client.level.registryAccess())
  }
  if (Platform.isLoaded('jei')) {
    let Category = Java.loadClass('vectorwing.farmersdelight.integration.jei.category.CookingRecipeCategory')
    Category.ltSetPreview(preview)
  }
  if (Platform.isLoaded('emi')) {
    let Recipe = Java.loadClass('vectorwing.farmersdelight.integration.emi.recipe.CookingPotEmiRecipe')
    Recipe.ltSetPreview(preview)
  }

  NetworkEvents.dataReceived(channel, event => {
    readyMenu = event.data.getBoolean('ready') ? event.data.getInt('menu') : -1
  })

  // 前景坐标以面板左上角为原点。沿用进度箭头的轮廓，约 2.6 秒明暗一轮。
  NativeEvents.onEvent(Foreground, event => {
    let screen = event.getContainerScreen()
    if (!(screen instanceof PotScreen)) return
    let menu = screen.getMenu()
    if (menu.containerId !== readyMenu || menu.getCookProgressionScaled() > 0) return
    let graphics = event.getGuiGraphics()
    let alpha = 0.34 + 0.26 * Math.sin(Date.now() * Math.PI * 2 / 2600)
    let color = RenderSystem.getShaderColor()
    let r = color[0], g = color[1], b = color[2], a = color[3]
    RenderSystem.backupGlState(glState)
    try {
      RenderSystem.enableBlend()
      RenderSystem.defaultBlendFunc()
      graphics.setColor(1, 0.96, 0.82, alpha)
      graphics['blit(net.minecraft.resources.ResourceLocation,int,int,int,int,int,int)'](texture, 89, 25, 176, 15, 24, 17)
    } finally {
      graphics.setColor(r, g, b, a)
      RenderSystem.restoreGlState(glState)
    }
  })

  // 用原进度箭头的纹理坐标和宽度。打开配方书后面板会平移，窄窗口则会遮住锅。
  function onArrow(screen, x, y) {
    if (!(screen instanceof PotScreen)) return false
    if (screen.width < 379 && screen.getRecipeBookComponent().isVisible()) return false
    let dx = x - screen.getGuiLeft() - 89
    let dy = y - screen.getGuiTop() - 25
    return dx >= 0 && dx < 24 && dy >= 0 && dy < 17
  }

  NativeEvents.onEvent(Press, event => {
    let screen = event.getScreen()
    if (event.getButton() !== 0 || !onArrow(screen, event.getMouseX(), event.getMouseY())) return
    event.setCanceled(true)
    let request = new CompoundTag()
    request.putInt('menu', screen.getMenu().containerId)
    Client.player.sendData(channel, request)
  })

  NativeEvents.onEvent(Render, event => {
    let screen = event.getScreen()
    let x = event.getMouseX()
    let y = event.getMouseY()
    if (!onArrow(screen, x, y) || screen.getMenu().getCookProgressionScaled() > 0) return
    let graphics = event.getGuiGraphics()
    let left = screen.getGuiLeft() + 89
    let top = screen.getGuiTop() + 25
    graphics['fill(int,int,int,int,int)'](left, top, left + 24, top + 17, 0x38fff4cb)
    let tip = Text.translate('gui.letstogether.cooking.start')
    graphics['renderTooltip(net.minecraft.client.gui.Font,net.minecraft.network.chat.Component,int,int)'](Client.font, tip, x, y)
  })
})()
