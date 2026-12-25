(() => {
  if (!Platform.isLoaded('tooltipoverhaul')) return

  let TooltipContext = Java.loadClass('dev.xylonity.tooltipoverhaul.client.render.TooltipContext')
  let TooltipRenderer = Java.loadClass('dev.xylonity.tooltipoverhaul.client.render.TooltipRenderer')
  let EquippedContextCalculator = Java.loadClass('dev.xylonity.tooltipoverhaul.client.util.EquippedContextCalculator')
  let Constants = Java.loadClass('dev.xylonity.tooltipoverhaul.client.util.Constants')
  let RenderUtils = Java.loadClass('dev.xylonity.tooltipoverhaul.client.util.RenderUtils')
  let LayoutStyle = Java.loadClass('dev.xylonity.tooltipoverhaul.client.layout.TooltipLayout$Style')
  let TooltipLayer = Java.loadClass('dev.xylonity.tooltipoverhaul.client.layer.ITooltipLayer')
  let InnerOverlayLayer = Java.loadClass('dev.xylonity.tooltipoverhaul.client.layer.impl.InnerOverlayLayer')
  let DividerLineLayer = Java.loadClass('dev.xylonity.tooltipoverhaul.client.layer.impl.DividerLineLayer')
  let LayerDepth = Java.loadClass('dev.xylonity.tooltipoverhaul.client.layer.LayerDepth')
  let DefaultBackground = Java.loadClass('dev.xylonity.tooltipoverhaul.client.style.background.DefaultBackground')
  let DefaultOverlay = Java.loadClass('dev.xylonity.tooltipoverhaul.client.style.overlay.DefaultOverlay')
  let DefaultShadow = Java.loadClass('dev.xylonity.tooltipoverhaul.client.style.shadow.DefaultShadow')
  let DefaultText = Java.loadClass('dev.xylonity.tooltipoverhaul.client.style.text.DefaultText')
  let TooltipsConfig = Java.loadClass('dev.xylonity.tooltipoverhaul.config.TooltipsConfig')
  let Screen = Java.loadClass('net.minecraft.client.gui.screens.Screen')
  let ClientTextTooltip = Java.loadClass('net.minecraft.client.gui.screens.inventory.tooltip.ClientTextTooltip')
  let ClientTooltipComponent = Java.loadClass('net.minecraft.client.gui.screens.inventory.tooltip.ClientTooltipComponent')
  let dcstackGrid = null
  if (Platform.isLoaded('dcstack')) {
    try {
      dcstackGrid = Java.loadClass('tfh.dcstack.screen.ExpandedPanel$GridTooltip')
    } catch (error) {
      // 没有网格提示组件时继续使用默认提示逻辑。
    }
  }
  let RenderTooltipPre = Java.loadClass('net.neoforged.neoforge.client.event.RenderTooltipEvent$Pre')
  let Vec2 = Java.loadClass('net.minecraft.world.phys.Vec2')
  let ArrayList = Java.loadClass('java.util.ArrayList')
  let EventPriority = Java.loadClass('net.neoforged.bus.api.EventPriority')
  let descriptionMarker = 'letstogether:item_description'
  let frameLeft = 3
  let frameRight = 2
  let frameY = 2
  let frameWidth = frameLeft + frameRight
  let titlePaddingX = 4
  let titlePaddingY = 3
  let titleOverlap = 2
  let minBodyOverhang = 4
  let insetTitleFailed = false

  function disableInsetTitle(error) {
    if (insetTitleFailed) return
    insetTitleFailed = true
    console.warn('[Tooltip Overhaul] 已停用嵌入标题框。' + error)
  }

  function hasInsetTitle(context, actions) {
    let lines = context.getComponents()
    return !lines.isEmpty() && (lines.size() > 1 || actions.length > 0) &&
      lines.get(0) instanceof ClientTextTooltip &&
      context.getLayoutStyle().equals(LayoutStyle.CLASSIC) && !context.hasIcon() && !RenderUtils.hasRating(context)
  }

  function isBlankLine(line) {
    return line instanceof ClientTextTooltip &&
      line.getText().accept((index, style, codePoint) => codePoint <= 32 || codePoint === 0x3000)
  }

  function descriptionEnd(lines) {
    let end = 1
    for (let i = 1; i < lines.size(); i++) {
      let line = lines.get(i)
      if (line instanceof ClientTextTooltip &&
          !line.getText().accept((index, style) => style.getInsertion() !== descriptionMarker)) {
        end = i + 1
      } else if (end > 1 && !isBlankLine(line)) {
        break
      }
    }
    return end
  }

  function addDivider(context, view, index, blank) {
    let nativeHeight = Constants.getDividerLineFullPadding(context)
    let height = blank === null ? nativeHeight : Math.max(nativeHeight, blank.getHeight())
    let lineOffset = Constants.getDividerLineTopPadding(context) + Math.floor((height - nativeHeight) / 2)

    // 将原生分隔线作为正文组件，随文字一起滚动、裁切。
    let component = Java.cast(ClientTooltipComponent, {
      getWidth: () => 0,
      getHeight: () => height,
      renderText: () => {},
      renderImage: (font, x, y) => {
        if (view.dividerLayer === null) return
        try {
          view.dividerLayer.render(context, new Vec2(x, y + lineOffset))
        } catch (error) {
          disableInsetTitle(error)
        }
      }
    })
    if (blank === null) view.lines.add(index, component)
    else view.lines.set(index, component)
  }

  function restoreTooltipBody(view) {
    if (view === null) return
    view.lines.clear()
    view.lines.addAll(view.originals)
  }

  function appendKnowledgeActions(context, lines, actions) {
    let maxWidth = Math.max(40, Math.floor(context.getScreenWidth() * TooltipsConfig.MAX_TOOLTIP_WIDTH / 100) - context.getPaddingX() * 2)
    let font = context.getFont()
    for (let action of actions) {
      let description = action.discovered
        ? letstogetherKnowledge.describe(action.id)
        : letstogetherKnowledge.hint(action.id)
      // 不换行空格让项目符号留在正文首行。
      let text = Text.literal('•\u00a0').withColor(action.discovered ? 0xAAAAAA : 0x555555)
        ['append(net.minecraft.network.chat.Component)'](description)
      font.split(text, maxWidth).forEach(line => lines.add(ClientTooltipComponent.create(line)))
    }
  }

  function pageMarks(hasDetails, showUses) {
    let marks = Text.literal('-').withColor((hasDetails ? !showUses : showUses) ? 0xFFFFFF : 0x555555)
    if (hasDetails) {
      marks.append(Text.literal(' '))
      marks.append(Text.literal('-').withColor(showUses ? 0xFFFFFF : 0x555555))
    }
    // 原生文字组件自带 Minecraft 字体阴影。
    return ClientTooltipComponent.create(marks.getVisualOrderText())
  }

  function prepareTooltipBody(context, actions) {
    let lines = context.getComponents()
    let hasUses = actions.length > 0
    let introEnd = descriptionEnd(lines)
    let useDivider = context.hasDividerLine()
    let details = introEnd
    while (details < lines.size() && isBlankLine(lines.get(details))) details++
    let hasDetails = details < lines.size()
    if (!hasUses && (!useDivider || introEnd === 1 || !hasDetails)) return null

    let view = { lines, originals: new ArrayList(lines), dividerLayer: null, leftAlignFrom: -1 }
    let showUses = hasUses && Screen.hasControlDown()
    let following = !showUses && hasDetails ? lines.get(introEnd) : null

    try {
      if (showUses) {
        lines.subList(1, lines.size()).clear()
        appendKnowledgeActions(context, lines, actions)
        view.leftAlignFrom = 1
      }

      if (!showUses && useDivider && introEnd > 1 && hasDetails) {
        addDivider(context, view, introEnd, isBlankLine(following) ? following : null)
      }

      if (hasUses) {
        if (useDivider && lines.size() > 1) addDivider(context, view, lines.size(), null)
        lines.add(pageMarks(hasDetails, showUses))
      }
      return view
    } catch (error) {
      restoreTooltipBody(view)
      throw error
    }
  }

  function initInsetTitle(context, renderer) {
    let lines = context.getComponents()
    let titleLine = lines.get(0)
    let font = context.getFont()
    let textWidth = titleLine.getWidth(font)
    let title = { width: textWidth + titlePaddingX * 2, height: font.lineHeight + titlePaddingY * 2 }
    let paddingX = context.getPaddingX()
    let sideMargin = Math.max(frameLeft, paddingX)
    let minBodyWidth = Math.min(
      title.width + minBodyOverhang * 2 - frameWidth,
      context.getScreenWidth() - sideMargin * 2
    )
    // 原生尺寸计算会加上标题分隔线的高度，测量时从标题占用的高度中扣除。
    let dividerSpace = context.hasDividerLine() && lines.size() > 1 ? Constants.getDividerLineFullPadding(context) : 0
    let measure = Java.cast(ClientTooltipComponent, {
      getWidth: () => Math.max(textWidth, minBodyWidth - paddingX * 2),
      getHeight: () => title.height - titleOverlap - dividerSpace
    })
    lines.set(0, measure)
    try {
      renderer.init()
    } finally {
      lines.set(0, titleLine)
    }
    return title
  }

  function panelFromBounds(left, top, right, bottom) {
    return {
      position: new Vec2(left + frameLeft, top + frameY),
      size: new Vec2(right - left - frameWidth, bottom - top - frameY * 2)
    }
  }

  function calculateInsetTitleLayout(context, title) {
    let position = context.getTooltipPosition()
    let size = context.getTooltipSize()
    let bodyLeft = Math.round(position.x) - frameLeft
    let bodyRight = bodyLeft + Math.round(size.x) + frameWidth
    let centerX = (bodyLeft + bodyRight) / 2
    let titleLeft = Math.round(centerX - title.width / 2)
    let titleTop = Math.round(position.y) - frameY
    let titleBottom = titleTop + title.height
    let bodyTop = titleBottom - titleOverlap
    let bodyBottom = titleTop + Math.round(size.y) + frameY * 2

    return {
      centerX: centerX,
      titleTextX: titleLeft + titlePaddingX,
      titleTextY: titleTop + titlePaddingY,
      title: panelFromBounds(titleLeft, titleTop, titleLeft + title.width, titleBottom),
      body: panelFromBounds(bodyLeft, bodyTop, bodyRight, bodyBottom)
    }
  }

  function centeredTextComponent(line, font, centerX) {
    let width = line.getWidth(font)
    let height = line.getHeight()
    let centeredX = Math.round(centerX - width / 2)
    return Java.cast(ClientTooltipComponent, {
      getWidth: () => width,
      getHeight: () => height,
      renderImage: () => {},
      renderText: (renderFont, x, y, matrix, buffer) => {
        try {
          line.renderText(renderFont, centeredX, y, matrix, buffer)
        } catch (error) {
          disableInsetTitle(error)
        }
      }
    })
  }

  function placeBodyTextLayer(layer, layout, leftAlignFrom) {
    // 首项保留零高度占位，原生文字层会从正文起点开始排版和裁切。
    let bodyStart = Java.cast(ClientTooltipComponent, {
      getWidth: () => 0,
      getHeight: () => 0,
      renderText: () => {},
      renderImage: () => {}
    })
    return placePanelLayer(layer, layout.body, context => {
      let lines = context.getComponents()
      let originals = new ArrayList(lines)
      let font = context.getFont()
      try {
        lines.set(0, bodyStart)
        for (let i = 1; i < lines.size(); i++) {
          if (leftAlignFrom !== -1 && i >= leftAlignFrom && i < lines.size() - 1) continue
          let line = originals.get(i)
          if (line instanceof ClientTextTooltip) lines.set(i, centeredTextComponent(line, font, layout.centerX))
        }
        layer.renderInternal(context)
      } finally {
        lines.clear()
        lines.addAll(originals)
      }
    })
  }

  function placePanelLayer(layer, panel, draw) {
    return Java.cast(TooltipLayer, {
      getLayerDepth: () => layer.getLayerDepth(),
      renderInternal: context => {
        let position = context.getTooltipPosition()
        let size = context.getTooltipSize()
        try {
          context.setTooltipPosition(panel.position)
          context.setTooltipSize(panel.size)
          if (draw === undefined) layer.renderInternal(context)
          else draw(context)
        } catch (error) {
          disableInsetTitle(error)
        } finally {
          context.setTooltipPosition(position)
          context.setTooltipSize(size)
        }
      }
    })
  }

  function renderAtDepth(context, layer, depth) {
    let pose = context.getPose()
    pose.pushPose()
    try {
      context.translate(0, 0, depth - layer.getLayerDepth().getZ())
      layer.renderInternal(context)
    } finally {
      pose.popPose()
    }
  }

  function insetTitle(context, title, bodyView) {
    let layout = calculateInsetTitleLayout(context, title)
    let textDepth = LayerDepth.TEXT.getZ()
    let originalLayers = context.getTooltipLayers()
    let background = originalLayers.get(0)
    let layers = new ArrayList()
    let border = null
    let shadow = null
    let titleIndex = 0
    for (let i = 0; i < originalLayers.size(); i++) {
      let layer = originalLayers.get(i)
      if (layer instanceof InnerOverlayLayer) {
        border = layer
      } else if (layer instanceof DefaultShadow) {
        shadow = layer
      } else if (layer instanceof DefaultOverlay) {
        layers.add(placePanelLayer(layer, layout.body))
        titleIndex = layers.size()
      } else if (layer instanceof DividerLineLayer) {
        if (bodyView !== null) bodyView.dividerLayer = layer
      } else if (layer instanceof DefaultText) {
        layers.add(placeBodyTextLayer(layer, layout, bodyView === null ? -1 : bodyView.leftAlignFrom))
        titleIndex = layers.size()
      } else if (!(layer instanceof DefaultBackground)) {
        layers.add(layer)
      }
    }

    // 异型边框最前可到 OVERLAY，标题底板、边线和文字依次绘制在它上方。
    let titleDepth = LayerDepth.OVERLAY.getZ() + 1
    layers.add(titleIndex, placePanelLayer(background, layout.title, context => {
      renderAtDepth(context, background, titleDepth)
      renderAtDepth(context, border, titleDepth + 1)
      context.flush()
      context.push(() => {
        context.translate(0, 0, titleDepth + 2)
        context.getComponents().get(0).renderText(context.getFont(), layout.titleTextX, layout.titleTextY,
          context.getPose().last().pose(), context.getGraphics().bufferSource())
        context.flush()
      })
    }))
    layers.add(0, placePanelLayer(background, layout.body, context => {
      if (shadow !== null) shadow.renderInternal(context)
      background.renderInternal(context)
      renderAtDepth(context, border, textDepth - 3)
      context.flush()
    }))
    context.setTooltipLayers(layers)
  }

  if (Platform.isLoaded('item_descriptions')) {
    let ItemTooltipEvent = Java.loadClass('net.neoforged.neoforge.event.entity.player.ItemTooltipEvent')
    let DescriptionStyles = Java.loadClass('cc.cassian.item_descriptions.client.helpers.ModStyle')

    NativeEvents.onEvent(EventPriority.HIGHEST, ItemTooltipEvent, () => {
      let style = DescriptionStyles.ITEM_DESCRIPTIONS
      if (style !== null && style.getInsertion() !== descriptionMarker) {
        DescriptionStyles.ITEM_DESCRIPTIONS = style.withInsertion(descriptionMarker)
      }
    })
  }

  NativeEvents.onEvent(EventPriority.LOWEST, RenderTooltipPre, event => {
    if (insetTitleFailed) return
    let stack = event.getItemStack()
    let components = event.getComponents()
    if (event.isCanceled() || stack.isEmpty() || components.isEmpty()) return

    // 展开网格自带标题。只跳过这一层，格内物品的独立提示仍使用嵌入标题。
    if (dcstackGrid !== null) {
      for (let i = 0; i < components.size(); i++) {
        if (components.get(i) instanceof dcstackGrid) return
      }
    }

    let graphics = event.getGraphics()
    let font = event.getFont()
    let x = event.getX()
    let y = event.getY()
    let width = event.getScreenWidth()
    let height = event.getScreenHeight()
    let positioner = event.getTooltipPositioner()
    let lines = new ArrayList(components)
    let context = new TooltipContext(graphics, font, lines, x, y, width, height, positioner, stack, true)
    let renderer = new TooltipRenderer(context)
    let actions = letstogetherKnowledge.actionsFor(stack)
    if (!hasInsetTitle(context, actions) || !renderer.canRender()) return

    // Pre 在模组完成原始布局后触发。用原来的渲染器重排两块面板，再接管这一次绘制。
    let equipped = EquippedContextCalculator.from(graphics, font, x, y, positioner, stack, width, height)
    let equippedRenderer = null
    let mainView = null
    let equippedView = null
    try {
      try {
        let equippedTitle = null
        if (equipped !== null) {
          context.setOtherTooltipContext(equipped)
          equipped.setOtherTooltipContext(context)
          equippedRenderer = new TooltipRenderer(equipped)
          let equippedActions = letstogetherKnowledge.actionsFor(equipped.getStack())
          if (hasInsetTitle(equipped, equippedActions)) {
            equippedView = prepareTooltipBody(equipped, equippedActions)
            equippedTitle = initInsetTitle(equipped, equippedRenderer)
          } else {
            equippedRenderer.init()
          }
        }

        mainView = prepareTooltipBody(context, actions)
        let mainTitle = initInsetTitle(context, renderer)
        if (equippedRenderer !== null) {
          equippedRenderer.adjustLayout()
          renderer.adjustLayout()
        }
        if (equippedTitle !== null) insetTitle(equipped, equippedTitle, equippedView)
        insetTitle(context, mainTitle, mainView)
      } catch (error) {
        disableInsetTitle(error)
        return
      }

      if (renderer.render()) {
        if (equippedRenderer !== null) equippedRenderer.render()
        event.setCanceled(true)
      }
    } finally {
      restoreTooltipBody(mainView)
      restoreTooltipBody(equippedView)
    }
  })
})()
