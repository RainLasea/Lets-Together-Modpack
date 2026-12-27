(() => {
  if (!Platform.isLoaded('diegesis')) return

  let Book = Java.loadClass('com.pockyl.diegesis.api.client.book.Book')
  let BookModel = Java.loadClass('com.pockyl.diegesis.impl.client.book.BookModel')
  let BookStyle = Java.loadClass('com.pockyl.diegesis.api.client.book.BookStyle')
  let BookSource = Java.loadClass('com.pockyl.diegesis.api.client.book.BookSource')
  let BookPage = Java.loadClass('com.pockyl.diegesis.api.client.book.BookPage')
  let BookPageDrawer = Java.loadClass('com.pockyl.diegesis.api.client.book.BookPageDrawer')
  let StationView = Java.loadClass('com.pockyl.diegesis.api.client.StationView')
  let NodeView = Java.loadClass('com.pockyl.diegesis.api.client.NodeView')
  let NodeDefinition = Java.loadClass('com.pockyl.diegesis.api.scene.NodeDefinition')
  let RenderPre = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$Render$Pre')
  let BackgroundRendered = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$BackgroundRendered')
  let TooltipPre = Java.loadClass('net.neoforged.neoforge.client.event.RenderTooltipEvent$Pre')
  let EventPriority = Java.loadClass('net.neoforged.bus.api.EventPriority')
  let DefaultTooltipPositioner = Java.loadClass('net.minecraft.client.gui.screens.inventory.tooltip.DefaultTooltipPositioner')
  let Press = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$MouseButtonPressed$Pre')
  let Release = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$MouseButtonReleased$Pre')
  let Drag = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$MouseDragged$Pre')
  let Scroll = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$MouseScrolled$Pre')
  let TickPost = Java.loadClass('net.neoforged.neoforge.client.event.ClientTickEvent$Post')
  let Minecraft = Java.loadClass('net.minecraft.client.Minecraft')
  let LightTexture = Java.loadClass('net.minecraft.client.renderer.LightTexture')
  let AbstractTexture = Java.loadClass('net.minecraft.client.renderer.texture.AbstractTexture')
  let TextureTarget = Java.loadClass('com.mojang.blaze3d.pipeline.TextureTarget')
  let Lighting = Java.loadClass('com.mojang.blaze3d.platform.Lighting')
  let PoseStack = Java.loadClass('com.mojang.blaze3d.vertex.PoseStack')
  let VertexSorting = Java.loadClass('com.mojang.blaze3d.vertex.VertexSorting')
  let RenderSystem = Java.loadClass('com.mojang.blaze3d.systems.RenderSystem')
  let Matrix4f = Java.loadClass('org.joml.Matrix4f')
  let Quaternionf = Java.loadClass('org.joml.Quaternionf')
  let Vector3f = Java.loadClass('org.joml.Vector3f')
  let Collections = Java.loadClass('java.util.Collections')
  let ArrayList = Java.loadClass('java.util.ArrayList')
  let Optional = Java.loadClass('java.util.Optional')
  let FieldUtils = Java.loadClass('org.apache.commons.lang3.reflect.FieldUtils')
  let Integer = Java.loadClass('java.lang.Integer')
  let Float = Java.loadClass('java.lang.Float')
  let BookMath = Java.loadClass('com.pockyl.diegesis.impl.book.BookMath')
  let ImageButton = Java.loadClass('net.minecraft.client.gui.components.ImageButton')
  let guiLights = Platform.isLoaded('polytone') ? Java.loadClass('net.mehvahdjukaar.polytone.Polytone').LIGHTMAPS : null
  let adapters = []
  let active = null
  let capturing = null

  // 原界面必须先调用 Screen.renderBackground，且书的底图与内容分开绘制。
  // layout 返回书脊中心及单页宽高，page 返回用于识别换页的分组和页码。
  function registerBook(adapter) {
    adapters.push(adapter)
    ClientEvents.generateAssets('last', event => {
      let blank = event.loadTexture(ID.mc('letstogether:gui/books/transparent'))
      event.texture(ID.mc(adapter.background), blank)
    })
  }

  // 直接把离屏颜色附件交给 PageCanvas.image，不逐帧读回像素。
  function createSurface(index, width, height) {
    let id = ID.mc('letstogether:books/surface_' + index)
    let target = new TextureTarget(width, height, true, Minecraft.ON_OSX)
    target.setClearColor(0, 0, 0, 0)
    let texture = new JavaAdapter(AbstractTexture, {
      load: function(manager) {},
      getId: function() { return target.getColorTextureId() },
      releaseId: function() {} // 颜色附件由 TextureTarget 统一释放。
    })
    Client.getTextureManager()['register(net.minecraft.resources.ResourceLocation,net.minecraft.client.renderer.texture.AbstractTexture)'](id, texture)
    return { id, target }
  }

  function dispose() {
    if (!active) return
    for (let surface of active.surfaces) {
      Client.getTextureManager().release(surface.id)
      surface.target.destroyBuffers()
    }
    active = null
  }

  // 这个实例不要求手持图鉴。给 Book.frame 提供屏幕上的阅读节点，
  // 让 Diegesis 自己计算展开、晃动和翻页，不占用世界里的工作站。
  function createView(state) {
    let definition = NodeDefinition.builder('book_open').build()
    let empty = Optional.empty()
    let node = Java.cast(NodeView, {
      definition: () => definition,
      extra: () => null,
      isVisible: () => true,
      isHovered: () => false,
      setVisible: () => {},
      setPointedAt: () => {},
      setTooltip: tip => { state.tip = tip },
      setTooltipItem: stack => { state.tipItem = stack },
      scenePosition: () => new Vector3f(),
      moveTo: (x, y, z) => { state.bob = y },
      scaleTo: scale => { state.scale = scale },
      rotateTo: (x, y, z) => {
        let rad = Math.PI / 180
        state.sway.rotationYXZ(y * rad, x * rad, z * rad)
      }
    })
    let bookNode = Optional.of(node)
    return Java.cast(StationView, {
      node: () => bookNode,
      level: () => Client.level,
      pos: () => Client.player.blockPosition(),
      isFocused: () => true,
      isPointerHeld: () => !!state.repeat,
      pointerOn: () => state.pointer || empty,
      screenOn: () => empty
    })
  }

  // 左、右静止页之后，Diegesis 会再画一张翻动中的纸。
  // 它过书脊后换面，此时要从另一帧取内容。
  function drawSide(state, canvas) {
    let left = canvas.leftPage()
    let moving = state.draws++ === 2
    let old = !canvas.live() && ((left === (state.direction > 0)) !== moving)
    let surface = state.surfaces[old ? 1 - state.front : state.front]
    let box = state.box
    let sx = canvas.width() / box.pageWidth
    let sy = canvas.height() / box.pageHeight
    // 两页在书脊处各多取半个纹理像素，避免透视变换后露出采样缝。
    let overlap = moving ? 0 : 0.5 / Client.getWindow().getGuiScale()
    let u = left ? 0 : box.centerX - overlap
    let width = left ? box.centerX + overlap : state.width - u
    if (left && !moving) {
      // 只在静止页下方的折痕处补色，不把这条线带到翻动的纸张上。
      canvas.rect(canvas.width() - 0.5, 0, 1, canvas.height(), 0xffc7b696 | 0, 0)
    }
    // 纹理的 V 轴朝上，保留伸出纸边的书签。
    canvas.image(surface.id, 1, 1, u / state.width, 1, width / state.width, -1,
      left ? canvas.width() - box.centerX * sx : -overlap * sx, canvas.height() / 2 - box.centerY * sy,
      width * sx, state.height * sy, -1, 1)

    // 让翻动的纸和对应的控件纹理始终使用同一跨页，包括切换分类的那一帧。
    let spread = surface.spread
    if (spread) {
      let drawer = left ? state.journal.leftDrawer(spread) : state.journal.drawer(spread)
      if (drawer) drawer.draw(canvas, spread)
    }
  }

  function screenSource(state) {
    let drawer = Java.cast(BookPageDrawer, (canvas, page) => drawSide(state, canvas))
    let pages = Collections.singletonList(new BookPage(state.adapter.background, Item.of('minecraft:book'), Collections.emptyList()))
    return Java.cast(BookSource, {
      pages: () => pages,
      memory: () => state.adapter.background,
      spreads: () => true,
      sorted: () => false,
      leftDrawer: () => drawer,
      drawer: () => drawer
    })
  }

  // 只借用手记的内容和链接。图鉴始终只有一个 Book 和一个待绘制的跨页，
  // 翻页由 Field Guide 自己的折角控制，Diegesis 不会再生成另一套箭头。
  function selectSpread(state, index, sound) {
    if (!state || !state.pages || !state.corners) return
    let count = state.pages.size()
    let next = BookMath.turned(state.index, index - state.index, count, false)
    if (next === state.index) return
    state.index = next
    state.adapter.lastFishKey = String(state.pages.get(next).key())
    if (sound) state.corners.next.playDownSound(Client.getSoundManager())
  }

  function fishPage(screen, state) {
    let now = Date.now()
    if (!state.journal) state.journal = state.adapter.createJournal()
    if (!state.corners) {
      // 直接接管图鉴原按钮，沿用材质、坐标、悬停、键盘焦点和音效。
      let prev = FieldUtils.readDeclaredField(screen, 'prevPageButton', true)
      let next = FieldUtils.readDeclaredField(screen, 'nextPageButton', true)
      prev.setPressActionFancyMenu(() => selectSpread(state, state.index - 1, false))
      next.setPressActionFancyMenu(() => selectSpread(state, state.index + 1, false))
      state.corners = { prev, next }
      let search = findSearchBox(screen, state.adapter.searchBox)
      if (search) search.visible = false
    }
    let entering = !state.page || !state.page.spread
    if (entering || now >= state.refreshAt) {
      state.refreshAt = now + 250
      let pages = state.journal.pages(state.view)
      // AnglerJournal 根据进度、语言和当前地区缓存页面。目录变化时按鱼种 ID 保留位置。
      if (entering || pages !== state.pages) {
        let key = !state.pages && state.journal.current(state.view)
        state.pages = pages
        state.links = new Map()
        for (let i = 0; i < pages.size(); i++) state.links.set(String(pages.get(i).key()), i)
        state.index = state.links.get(String(key || state.adapter.lastFishKey)) || 0
        state.adapter.lastFishKey = String(pages.get(state.index).key())
      }
    }
    if (state.repeat) {
      let turn = state.repeat
      if (!turn.button.isHovered()) state.repeat = null
      else if (BookMath.repeatDue((now - turn.start) / 1000, turn.done)) {
        turn.done++
        selectSpread(state, state.index + turn.by, true)
      }
    }
    state.corners.prev.visible = state.index > 0
    state.corners.next.visible = state.index + 1 < state.pages.size()
    return { group: state.adapter.fishId, index: state.index, direction: 1, spread: state.pages.get(state.index) }
  }

  function openBook(adapter, screen, main) {
    let state = {
      adapter, front: 0, direction: 1, last: Date.now(),
      surfaces: [], sway: new Quaternionf(), scale: 1, bob: 0, inverse: new Matrix4f()
    }
    state.view = createView(state)
    let style = (adapter.style || BookStyle.DEFAULT).withSearch(false).withMovable(false)
    state.book = new Book(screenSource(state), style)
    if (adapter.coverScale !== undefined) {
      // 只调整这本书的封面和封底，书脊同步缩短，纸张和点击坐标保持原尺寸。
      let model = BookModel.bake()
      let root = FieldUtils.readDeclaredField(model, 'root', true)
      for (let name of ['front_cover', 'back_cover']) {
        let cover = root.getChild(name)
        cover.xScale = adapter.coverScale
        cover.yScale = adapter.coverScale
      }
      root.getChild('spine').yScale = adapter.coverScale
      FieldUtils.writeDeclaredField(state.book, 'model', model, true)
    }
    state.book.toggle(state.view)
    state.surfaces.push(createSurface(0, main.width, main.height))
    main.bindWrite(true)
    return state
  }

  function updateBook(state, screen, main, mouseX, mouseY) {
    let now = Date.now()
    let dt = Math.min(0.1, (now - state.last) / 1000)
    state.last = now
    let next = state.adapter.page(screen, state)
    let prev = state.page
    let changed = prev && (next.group !== prev.group || next.index !== prev.index)
    if (changed) {
      if (next.group !== prev.group) state.repeat = null
      state.tip = null
      state.tipItem = null
      state.direction = next.group === prev.group ? Math.sign(next.index - prev.index) : next.direction
      if (state.surfaces.length === 1) {
        state.surfaces.push(createSurface(1, main.width, main.height))
        main.bindWrite(true)
      }
      state.front = 1 - state.front
      // 原模组负责分页，BookSource 始终只提供当前这一跨页。直接触发 beta.28 的
      // 翻页动画，避免额外生成配方书页码和另一组前后翻页按钮。
      FieldUtils.writeDeclaredField(state.book, 'flipWay', Integer['valueOf(int)'](state.direction), true)
      FieldUtils.writeDeclaredField(state.book, 'flip', Float['valueOf(float)'](0), true)
    }
    state.page = next
    state.surfaces[state.front].spread = next.spread
    state.pointer = null
    // 换页时让 Book 先清空旧页的悬停链接，避免点击到上一页的鱼种。
    if (next.spread && state.box && !changed) {
      // hit 已经求出纸面交点。把它从图鉴坐标换回书模型坐标，供 Book.followCursor 使用。
      let point = hit(state, mouseX, mouseY)
      let box = state.box
      let x = (box.centerX - point.x) * 4.32 * Math.sin(1.4625) / box.pageWidth
      let z = (box.centerY - point.y) * 5.76 / box.pageHeight
      state.pointer = Optional.of(new Vector3f(x, 0, z))
    }
    state.book.frame(state.view, dt)
    state.box = state.adapter.layout(screen)
    let guiScale = Client.getWindow().getGuiScale()
    state.width = main.viewWidth / guiScale
    state.height = main.viewHeight / guiScale

    // 相机看向书脊。书的局部 +X 指向左页，+Z 指向页顶，+Y 朝读者。
    let aspect = state.width / state.height
    state.focal = state.height / (2 * Math.tan(19 * Math.PI / 180))
    state.projection = new Matrix4f().setPerspective(38 * Math.PI / 180, aspect, 0.1, 80)
    let pose = new PoseStack()
    let distance = Math.max(13.5, 20 / aspect)
    pose['translate(double,double,double)'](0, state.bob - 0.1, -distance)
    let rotation = new Quaternionf().rotationX(-0.19).rotateY(Math.PI).rotateX(-Math.PI / 2)
    rotation['mul(org.joml.Quaternionfc)'](state.sway)
    pose['mulPose(org.joml.Quaternionf)'](rotation)
    pose.scale(state.scale, state.scale, state.scale)
    pose.last().pose()['invert(org.joml.Matrix4f)'](state.inverse)
    state.pose = pose
  }

  // 用相机逆矩阵把屏幕射线投回 Diegesis 的两个斜面，再还原为原界面的坐标。
  // 尺寸和倾角对应 Book.pageTilt、foldHeight 与 Page.image 的第 1 层。
  function hit(state, x, y) {
    let search = state.search
    if (search && search.isMouseOver(x, y)) return { x, y }
    let origin = state.inverse['transformPosition(float,float,float,org.joml.Vector3f)'](0, 0, 0, new Vector3f())
    let ray = state.inverse['transformDirection(float,float,float,org.joml.Vector3f)'](
      (x - state.width / 2) / state.focal, (state.height / 2 - y) / state.focal, -1, new Vector3f())
    let tilt = Math.PI / 2 - 1.4625
    let fold = (Math.sin(1.4625) + 0.09) * 0.72 + 0.525 * 0.06 / Math.cos(tilt)
    let ox = origin['get(int)'](0)
    let oy = origin['get(int)'](1)
    let dx = ray['get(int)'](0)
    let dy = ray['get(int)'](1)
    let t = (fold - oy) / dy
    let slope = Math.sign(ox + t * dx) * Math.tan(tilt)
    t = (fold + slope * ox - oy) / (dy - slope * dx)
    let box = state.box
    let point = {
      x: box.centerX - (ox + t * dx) * box.pageWidth / (4.32 * Math.cos(tilt)),
      y: box.centerY - (origin['get(int)'](2) + t * ray['get(int)'](2)) * box.pageHeight / 5.76
    }
    // 搜索框只接收屏幕坐标，避免在原来的投影位置产生第二个点击区。
    if (search && search.isMouseOver(point.x, point.y)) return { x: -1, y: -1 }
    return point
  }

  // Screen.renderBackground 会重绑主缓冲。等它完成才切换，纸上只留下图鉴内容。
  NativeEvents.onEvent(BackgroundRendered, event => {
    if (!capturing || !(event.getScreen() instanceof capturing.adapter.screen)) return
    event.getGuiGraphics().flush()
    let target = capturing.surfaces[capturing.front].target
    target.clear(Minecraft.ON_OSX)
    target.bindWrite(true)
  })

  function paint(state, graphics) {
    // 纸张使用带光照和雾的文字着色器。只在绘制书时使用 GUI 光照和中性颜色。
    let color = RenderSystem.getShaderColor()
    let r = color[0], g = color[1], b = color[2], a = color[3]
    let fogStart = RenderSystem.getShaderFogStart()
    let fogEnd = RenderSystem.getShaderFogEnd()
    let wasGui = guiLights && guiLights.isGui()
    let oldProjection = new Matrix4f()['set(org.joml.Matrix4fc)'](RenderSystem.getProjectionMatrix())
    let oldSorting = RenderSystem.getVertexSorting()
    let modelView = RenderSystem.getModelViewStack()
    modelView.pushMatrix()
    try {
      if (guiLights) guiLights.setupForGUI(true)
      RenderSystem.setShaderColor(1, 1, 1, 1)
      RenderSystem.setShaderFogStart(80)
      RenderSystem.setShaderFogEnd(81)
      modelView.identity()
      RenderSystem.applyModelViewMatrix()
      RenderSystem.setProjectionMatrix(state.projection, VertexSorting.DISTANCE_TO_ORIGIN)
      // Diegesis 的 IconLight 已将明暗写入顶点颜色。沿用 SmoothPass 的光照方向，
      // 直到 endBatch 提交完毕，避免 GUI 的方向光再次压暗鱼类和渔具图标。
      Lighting.setupLevel()
      RenderSystem.enableDepthTest()
      RenderSystem.clear(256, Minecraft.ON_OSX)
      state.draws = 0
      let buffers = graphics.bufferSource()
      state.book.paint(state.pose, buffers, LightTexture.FULL_BRIGHT)
      // GuiGraphics.flush 会在提交前关闭深度测试，立体书必须在深度测试开启时提交。
      buffers.endBatch()
    } finally {
      RenderSystem.clear(256, Minecraft.ON_OSX)
      RenderSystem.setShaderColor(r, g, b, a)
      RenderSystem.setShaderFogStart(fogStart)
      RenderSystem.setShaderFogEnd(fogEnd)
      if (guiLights) guiLights.setupForGUI(wasGui)
      modelView.popMatrix()
      RenderSystem.applyModelViewMatrix()
      RenderSystem.setProjectionMatrix(oldProjection, oldSorting)
      Lighting.setupFor3DItems()
    }
  }

  function findSearchBox(screen, type) {
    if (!type) return null
    let children = screen.children()
    for (let i = 0; i < children.size(); i++) {
      let widget = children.get(i)
      if (widget instanceof type && widget.visible) return widget
    }
    return null
  }

  // 条目直接画提示，标签和属性由 renderWithTooltip 延后绘制。
  // 两者在写入书页纹理前都经过 Pre，只保留本帧鼠标下的提示。
  NativeEvents.onEvent(EventPriority.HIGHEST, TooltipPre, event => {
    if (!capturing || capturing.page.spread || event.isCanceled()) return
    capturing.screenTip = {
      font: event.getFont(), stack: event.getItemStack(), components: new ArrayList(event.getComponents())
    }
    event.setCanceled(true)
  })

  function guideTooltip(graphics, tip, x, y) {
    // 沿用原组件和物品上下文，保留掉落概率、格式和 Tooltip Overhaul 的样式。
    // 控件的位置仍在书页坐标中，因此统一按屏幕鼠标定位。
    let previous = graphics.tooltipoverhaul$getTooltipStack()
    try {
      graphics.ldlib2$setTooltipStack(tip.stack)
      graphics.ldlib2$renderTooltipInternal(tip.font, tip.components, x, y, DefaultTooltipPositioner.INSTANCE)
    } finally {
      graphics.ldlib2$setTooltipStack(previous)
    }
  }

  function journalTooltip(state, screen, graphics, x, y) {
    let font = Client.font
    // 标签和手记的多行提示统一在屏幕坐标下显示。
    for (let widget of screen.children()) {
      if (widget instanceof state.adapter.tab && widget.visible && widget.isHovered()) {
        let text = FieldUtils.readDeclaredField(widget, 'tooltipText', true)
        graphics['renderTooltip(net.minecraft.client.gui.Font,net.minecraft.network.chat.Component,int,int)'](font, text, x, y)
        return
      }
    }
    if (state.tipItem && !state.tipItem.isEmpty()) {
      graphics['renderTooltip(net.minecraft.client.gui.Font,net.minecraft.world.item.ItemStack,int,int)'](font, state.tipItem, x, y)
    } else if (state.tip) {
      let lines = font.split(state.tip, Math.min(240, Math.floor(screen.width / 2) - 16))
      graphics['renderTooltip(net.minecraft.client.gui.Font,java.util.List,int,int)'](font, lines, x, y)
    }
  }

  NativeEvents.onEvent(RenderPre, event => {
    if (capturing) return
    let screen = event.getScreen()
    let adapter = adapters.find(it => screen instanceof it.screen)
    if (!adapter) return
    let main = Client.getMainRenderTarget()
    if (active && (active.adapter !== adapter || active.surfaces[0].target.width !== main.width ||
        active.surfaces[0].target.height !== main.height)) dispose()
    if (!active) active = openBook(adapter, screen, main)
    updateBook(active, screen, main, event.getMouseX(), event.getMouseY())
    let graphics = event.getGuiGraphics()
    // 分类切换时 Field Guide 会重建控件。保留当前输入框的焦点和文本，只分离绘制。
    let search = findSearchBox(screen, adapter.searchBox)
    active.search = search
    if (search) search.setY(screen.height - search.getHeight() - 10)
    let mouse = hit(active, event.getMouseX(), event.getMouseY())
    event.setCanceled(true)
    active.screenTip = null
    capturing = active
    try {
      if (search) search.visible = false
      let x = Math.floor(mouse.x), y = Math.floor(mouse.y)
      if (active.page.spread) {
        // 这一页的正文由手记绘制，保留图鉴原有的分类、滚动按钮和折角。
        screen.renderFieldGuideBackground(graphics, x, y, event.getPartialTick())
        for (let widget of screen.children()) {
          if (widget instanceof ImageButton && widget.visible) widget.render(graphics, x, y, event.getPartialTick())
        }
      } else screen.renderWithTooltip(graphics, x, y, event.getPartialTick())
      graphics.flush()
    } finally {
      if (search) search.visible = true
      capturing = null
      main.bindWrite(true)
    }
    paint(active, graphics)
    if (search) search.render(graphics, event.getMouseX(), event.getMouseY(), event.getPartialTick())
    if (active.page.spread) journalTooltip(active, screen, graphics, event.getMouseX(), event.getMouseY())
    else if (active.screenTip) guideTooltip(graphics, active.screenTip, event.getMouseX(), event.getMouseY())
  })

  // 直接把换算后的输入交回原界面，保留文本选区、拖动、滚轮与原有网络同步。
  function mouseEvent(type, forward) {
    NativeEvents.onEvent(type, event => {
      let screen = event.getScreen()
      if (!active || !active.page || !(screen instanceof active.adapter.screen)) return
      if (active.page.spread && !active.corners) return
      let p = hit(active, event.getMouseX(), event.getMouseY())
      event.setCanceled(true)
      forward(screen, event, p)
    })
  }

  mouseEvent(Press, (screen, event, p) => {
    // 右上角的书签由 Diegesis 绘制，关闭时仍走原界面的保存和返回流程。
    let box = active.box
    let x = (p.x - box.centerX) * 72 / box.pageWidth
    let y = (p.y - box.centerY) * 96 / box.pageHeight + 48
    if (event.getButton() === 0 && x >= 62 && x < 68 && y >= 0 && y < 13) {
      screen.onClose()
      return
    }
    let primary = active.page.spread && event.getButton() === 0
    if (primary) {
      let corners = active.corners
      for (let button of [corners.prev, corners.next]) {
        if (button.isMouseOver(p.x, p.y)) {
          active.repeat = { button, by: button === corners.prev ? -1 : 1, start: Date.now(), done: 1 }
        }
      }
    }
    // 鱼类分类已有正式条目，原生的「最近发现」网格在这页没有绘制，不能让它接收点击。
    if (!primary) {
      screen.mouseClicked(p.x, p.y, event.getButton())
      return
    }
    for (let widget of screen.children()) {
      if (widget instanceof ImageButton && widget.visible && widget.isMouseOver(p.x, p.y)) {
        screen.mouseClicked(p.x, p.y, event.getButton())
        return
      }
    }
    if (x < -72 || x >= 72 || y < 0 || y >= 96) return
    // 由原 PageCanvas 命中目录、栖息地、鱼种和返回链接，不接管整片页脚。
    let link = FieldUtils.readDeclaredField(active.book, 'pageLink', true)
    if (link != null && active.links.has(String(link))) selectSpread(active, active.links.get(String(link)), true)
  })
  mouseEvent(Release, (screen, event, p) => {
    active.repeat = null
    screen.mouseReleased(p.x, p.y, event.getButton())
  })
  mouseEvent(Scroll, (screen, event, p) => {
    if (active.page.spread) selectSpread(active, active.index - Math.sign(event.getScrollDeltaY()), true)
    else screen.mouseScrolled(p.x, p.y, event.getScrollDeltaX(), event.getScrollDeltaY())
  })
  mouseEvent(Drag, (screen, event, p) => {
    let prev = hit(active, event.getMouseX() - event.getDragX(), event.getMouseY() - event.getDragY())
    screen.mouseDragged(p.x, p.y, event.getMouseButton(), p.x - prev.x, p.y - prev.y)
  })

  NativeEvents.onEvent(TickPost, () => {
    if (active && !(Client.screen instanceof active.adapter.screen)) dispose()
  })

  // Rhino 的块内函数声明在延迟回调中可能是 undefined，辅助函数放在外层。
  function categoryId(screen) {
    let category = screen.getSelectedCategory()
    return category ? String(category.getId()) : 'index'
  }

  if (Platform.isLoaded('fieldguide')) {
    let BookScreen = Java.loadClass('com.evandev.fieldguide.client.gui.screens.BookScreen')
    let CategoryScreen = Java.loadClass('com.evandev.fieldguide.client.gui.screens.FieldGuideCategoryScreen')
    let JournalScreen = Java.loadClass('com.evandev.fieldguide.client.gui.screens.FieldGuideJournalScreen')
    let EntryScreen = Java.loadClass('com.evandev.fieldguide.client.gui.screens.FieldGuideEntryScreen')
    let SearchBox = Java.loadClass('com.evandev.fieldguide.client.gui.widget.FieldGuideSearchBox')
    let TabButton = Java.loadClass('com.evandev.fieldguide.client.gui.widget.TabButton')
    let fishId = 'letstogether:fish'
    let guide = { fishId }

    if (Platform.isLoaded('handson_fishing')) {
      let AnglerJournal = Java.loadClass('com.pockyl.handson_fishing.client.journal.AnglerJournal')
      let Category = Java.loadClass('com.evandev.fieldguide.api.Category')
      let GuideManager = Java.loadClass('com.evandev.fieldguide.client.ClientFieldGuideManager')
      let InitPost = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$Init$Post')
      let KeyPress = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$KeyPressed$Pre')
      let Interaction = Java.loadClass('net.neoforged.neoforge.client.event.InputEvent$InteractionKeyMappingTriggered')
      let MethodUtils = Java.loadClass('org.apache.commons.lang3.reflect.MethodUtils')
      let fish = new Category(ID.mc(fishId))
      fish.setIcon(ID.mc('fieldguide:textures/gui/icons/tropical_fish.png'))
      guide.createJournal = () => new AnglerJournal()
      ClientEvents.loggedOut(() => { guide.lastFishKey = null })

      // 使用服务端同步的鱼类分类；旧数据包没有此分类或图鉴过滤空分类时才补标签。
      NativeEvents.onEvent(InitPost, event => {
        let screen = event.getScreen()
        if (!(screen instanceof BookScreen)) return
        // Field Guide 重建分类时会同时替换两个折角按钮。
        if (active) {
          active.corners = null
          active.repeat = null
        }
        // 从搜索结果切回分类时，图鉴会按 ID 重新查找选中的分类。
        let registered = GuideManager.getCategories().get(fish.getId())
        if (registered) fish = registered
        else GuideManager.getCategories().put(fish.getId(), fish)
        let categories = screen.getSortedCategories()
        if (categories.contains(fish)) return
        let buttons = FieldUtils['readField(java.lang.Object,java.lang.String,boolean)'](screen, 'tabButtons', true)
        let index = Math.min(1, categories.size())
        let x = Math.trunc((screen.width - 300) / 2) - 8
        let tab = new TabButton(x, 0, 24, 24, fish, screen)
        categories.add(index, fish)
        buttons.add(index, tab)
        event.addListener(tab)
        MethodUtils['invokeMethod(java.lang.Object,boolean,java.lang.String)'](screen, true, 'updateTabVisibility')
      })

      NativeEvents.onEvent(KeyPress, event => {
        let screen = event.getScreen()
        if (!active || !active.page || !active.page.spread || !active.corners || !(screen instanceof CategoryScreen)) return
        if (categoryId(screen) !== fishId) return
        let code = event.getKeyCode()
        if (code < 266 || code > 269) return
        let target = code === 268 ? 0 : code === 269 ? active.pages.size() - 1 : active.index + (code === 266 ? -1 : 1)
        selectSpread(active, target, true)
        event.setCanceled(true)
      })

      // 旧存档已有的手记保留为快捷入口，在 Diegesis 接管手持交互之前打开鱼类页。
      NativeEvents.onEvent(Interaction, event => {
        if (!event.isUseItem() || !Client.player || Client.screen) return
        if (String(Client.player.getItemInHand(event.getHand()).getId()) !== 'handson_fishing:angler_journal') return
        event.setSwingHand(false)
        event.setCanceled(true)
        Client.setScreen(new CategoryScreen(GuideManager.getCategories().get(fish.getId()) || fish))
      })
    }
    Object.assign(guide, {
      screen: BookScreen,
      searchBox: SearchBox,
      tab: TabButton,
      background: 'fieldguide:gui/book',
      coverScale: 0.95,
      layout(screen) {
        return {
          centerX: Math.trunc((screen.width - 300) / 2) + 150,
          centerY: Math.trunc((screen.height - 200) / 2) + 101,
          pageWidth: 138,
          pageHeight: 164
        }
      },
      page(screen, state) {
        if (screen instanceof JournalScreen) {
          return { group: 'journal', index: Number(FieldUtils.readDeclaredField(screen, 'currentSpread', true)), direction: -1 }
        }
        if (screen instanceof EntryScreen) {
          let entry = FieldUtils.readDeclaredField(screen, 'entry', true)
          let parent = screen.getParentScreen()
          return { group: 'entry', index: parent ? parent.getCurrentEntries().indexOf(entry) : 0, direction: 1 }
        }
        let group = categoryId(screen)
        if (guide.createJournal && group === fishId && screen instanceof CategoryScreen) return fishPage(screen, state)
        let index = screen instanceof CategoryScreen ? Number(FieldUtils.readDeclaredField(screen, 'currentPage', true)) : 0
        return { group, index, direction: -1 }
      }
    })
    registerBook(guide)
  }
})()
