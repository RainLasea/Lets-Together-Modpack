(() => {
  // 需要跟随「显示HUD」的 NeoForge 图层，在这里追加注册 ID。
  let layers = [
    'diorama:minimap'
  ]
  let fadeMs = 240

  let RenderGuiPre = Java.loadClass('net.neoforged.neoforge.client.event.RenderGuiEvent$Pre')
  let RenderLayerPre = Java.loadClass('net.neoforged.neoforge.client.event.RenderGuiLayerEvent$Pre')
  let RenderLayerPost = Java.loadClass('net.neoforged.neoforge.client.event.RenderGuiLayerEvent$Post')
  let EventPriority = Java.loadClass('net.neoforged.bus.api.EventPriority')
  let RenderSystem = Java.loadClass('com.mojang.blaze3d.systems.RenderSystem')
  let GlStateManager = Java.loadClass('com.mojang.blaze3d.platform.GlStateManager')
  let GlStateBackup = Java.loadClass('net.neoforged.neoforge.client.GlStateBackup')
  let TextureUtil = Java.loadClass('com.mojang.blaze3d.platform.TextureUtil')
  let InternalGlFormat = Java.loadClass('com.mojang.blaze3d.platform.NativeImage$InternalGlFormat')
  let GameRenderer = Java.loadClass('net.minecraft.client.renderer.GameRenderer')
  let Tesselator = Java.loadClass('com.mojang.blaze3d.vertex.Tesselator')
  let VertexMode = Java.loadClass('com.mojang.blaze3d.vertex.VertexFormat$Mode')
  let DefaultVertexFormat = Java.loadClass('com.mojang.blaze3d.vertex.DefaultVertexFormat')
  let BufferUploader = Java.loadClass('com.mojang.blaze3d.vertex.BufferUploader')

  let background = global.letstogetherHudBackground
  let glState = new GlStateBackup()
  let startTime = 0
  let startOpacity = 0
  let targetOpacity = 0
  let opacity = 0
  let pendingLayer = null

  function resetFade() {
    startTime = 0
    startOpacity = 0
    targetOpacity = 0
    opacity = 0
    pendingLayer = null
  }

  NativeEvents.onEvent(RenderGuiPre, () => {
    pendingLayer = null
    if (!Client.isWindowActive() || Client.screen !== null || Client.options.hideGui) return resetFade()

    let target = Client.isKeyBindDown('letstogether.show_hud') ? 1 : 0
    if (target === opacity && target === targetOpacity) return
    let now = Date.now()
    // 换向时从当前透明度接续，只用剩余距离所需的时间。
    if (target !== targetOpacity || now < startTime) {
      startTime = now
      startOpacity = opacity
      targetOpacity = target
    }
    // easeOutQuad：按下和松开都立即响应，接近目标时减速。
    let duration = fadeMs * Math.abs(target - startOpacity)
    let t = duration > 0 ? Math.min(1, (now - startTime) / duration) : 1
    opacity = target + (startOpacity - target) * (1 - t) * (1 - t)
  })

  // 地图、边框、雷达和文字使用不同的着色器。仅在渐变期间保存绘制前的
  // RGB 画面，绘制后按剩余透明度叠回，使整个图层一起渐变。
  function captureBackground(graphics) {
    graphics.flush()
    let target = Client.getMainRenderTarget()
    let width = target.viewWidth
    let height = target.viewHeight
    let previous = GlStateManager._getInteger(0x8069) // GL_TEXTURE_BINDING_2D
    try {
      if (background.id < 0 || background.width !== width || background.height !== height) {
        if (background.id < 0) background.id = TextureUtil.generateTextureId()
        TextureUtil.prepareImage(InternalGlFormat.RGB, background.id, 0, width, height)
        GlStateManager['_texParameter(int,int,int)'](0x0DE1, 0x2801, 0x2600) // MIN_FILTER = NEAREST
        GlStateManager['_texParameter(int,int,int)'](0x0DE1, 0x2800, 0x2600) // MAG_FILTER = NEAREST
        background.width = width
        background.height = height
      }
      GlStateManager._bindTexture(background.id)
      GlStateManager._glCopyTexSubImage2D(0x0DE1, 0, 0, 0, 0, 0, width, height)
    } finally {
      GlStateManager._bindTexture(previous)
    }
  }

  let layerBounds = {}

  function blendBackground(graphics, id, alpha) {
    graphics.flush()
    // 与 GameRenderer 的正交投影保持一致。guiWidth/Height 会向上取整，
    // 用它们映射背景纹理会让不能整除 GUI 缩放倍数的窗口发生像素偏移。
    let window = Client.getWindow()
    let scale = window.getGuiScale()
    let w = window.getWidth() / scale
    let h = window.getHeight() / scale
    let bounds = layerBounds[id] ? layerBounds[id]() : [0, 0, w, h]
    if (!bounds) return
    let x0 = Math.max(0, bounds[0]), y0 = Math.max(0, bounds[1])
    let x1 = Math.min(w, bounds[2]), y1 = Math.min(h, bounds[3])
    if (x1 <= x0 || y1 <= y0) return
    let shader = RenderSystem.getShader()
    let texture = RenderSystem.getShaderTexture(0)
    let color = RenderSystem.getShaderColor()
    let r = color[0], g = color[1], b = color[2], a = color[3]
    RenderSystem.backupGlState(glState)
    try {
      RenderSystem.disableDepthTest()
      RenderSystem.depthMask(false)
      RenderSystem.colorMask(true, true, true, false)
      RenderSystem.enableBlend()
      RenderSystem.defaultBlendFunc()
      RenderSystem.setShader(() => GameRenderer.getPositionTexShader())
      RenderSystem['setShaderTexture(int,int)'](0, background.id)
      RenderSystem.setShaderColor(1, 1, 1, alpha)
      let quad = Tesselator.getInstance().begin(VertexMode.QUADS, DefaultVertexFormat.POSITION_TEX)
      quad.addVertex(x0, y0, 0).setUv(x0 / w, 1 - y0 / h)
      quad.addVertex(x0, y1, 0).setUv(x0 / w, 1 - y1 / h)
      quad.addVertex(x1, y1, 0).setUv(x1 / w, 1 - y1 / h)
      quad.addVertex(x1, y0, 0).setUv(x1 / w, 1 - y0 / h)
      BufferUploader.drawWithShader(quad.buildOrThrow())
    } finally {
      RenderSystem.setShaderColor(r, g, b, a)
      RenderSystem['setShaderTexture(int,int)'](0, texture)
      RenderSystem.setShader(() => shader)
      RenderSystem.restoreGlState(glState)
    }
  }

  let onHidden = {}
  if (Platform.isLoaded('diorama')) {
    let MinimapHud = Java.loadClass('dev.diorama.MinimapHud')
    let MinimapPositionScreen = Java.loadClass('dev.diorama.MinimapPositionScreen')
    layerBounds['diorama:minimap'] = () => {
      // covered() 依次给出地图和附加文字的矩形。无文字时第二个矩形全为零。
      let box = MinimapHud.covered()
      if (box === null) return null
      let left = box[0], right = box[2], bottom = box[3]
      if (box[6] > box[4]) {
        left = Math.min(left, box[4])
        right = Math.max(right, box[6])
        bottom = Math.max(bottom, box[7])
      }
      // 为边框和阴影留出余量。
      return [left - 4, box[1] - 4, right + 4, bottom + 4]
    }
    onHidden['diorama:minimap'] = event => {
      // 保留位置编辑器预览。淡出完成时让 Diorama 走一次原生隐藏分支，
      // 清除上一帧地图占用的区域，避免状态效果图标一直让位。
      if (Client.screen instanceof MinimapPositionScreen) return
      event.setCanceled(true)
      if (MinimapHud.shown() === null) return
      let options = Client.options
      let wasHidden = options.hideGui
      try {
        options.hideGui = true
        event.getLayer().render(event.getGuiGraphics(), event.getPartialTick())
      } finally {
        options.hideGui = wasHidden
      }
    }
  }

  NativeEvents.onEvent(EventPriority.LOWEST, RenderLayerPre, event => {
    let id = String(event.getName())
    if (!layers.includes(id)) return
    if (opacity === 0) {
      if (onHidden[id]) onHidden[id](event)
      else event.setCanceled(true)
    } else if (opacity < 1) {
      captureBackground(event.getGuiGraphics())
      pendingLayer = id
    }
  })

  NativeEvents.onEvent(EventPriority.HIGHEST, RenderLayerPost, event => {
    if (pendingLayer === null || pendingLayer !== String(event.getName())) return
    let id = pendingLayer
    pendingLayer = null
    blendBackground(event.getGuiGraphics(), id, 1 - opacity)
  })

  ClientEvents.loggedOut(() => {
    resetFade()
    if (background.id >= 0) {
      TextureUtil.releaseTextureId(background.id)
      background.id = -1
    }
  })
})()
