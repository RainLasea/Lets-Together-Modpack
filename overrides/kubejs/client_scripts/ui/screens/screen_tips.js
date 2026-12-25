// 在加载界面和 ESC 菜单显示小提示；修改后按 F3+T 重载。
// 布局与样式参考 Darkhax-Minecraft/Tips 的 1.21.1 TipRenderer 和默认配置。
// 换文沿用 MFn233/TipsExtension 的正弦透明度曲线，在完全淡出时更换正文。
(() => {
  let options = {
    showLoadingTips: true,
    showPauseTips: true,
    intervalSeconds: 15, // 一轮包含淡入、阅读和淡出。
    fadeSeconds: 0.8, // 单次淡入或淡出的时长。
    titleKey: 'tip.letstogether.title',
    widthFraction: 0.35,
    margin: 10
  }

  // 每项是一个翻译键，正文在 kubejs/assets/letstogether/lang/<语言>.json 中维护。
  // 加载界面和 ESC 菜单共用此列表。
  let tips = [
    'tip.letstogether.food',
    'tip.letstogether.leisure',
    'tip.letstogether.packname',
    'tip.letstogether.itemtip'
  ]

  let ChatFormatting = Java.loadClass('net.minecraft.ChatFormatting')
  let PauseScreen = Java.loadClass('net.minecraft.client.gui.screens.PauseScreen')
  let ScreenOpening = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$Opening')
  let ScreenRenderPost = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$Render$Post')
  let loadingScreens = [
    Java.loadClass('net.minecraft.client.gui.screens.LevelLoadingScreen'),
    Java.loadClass('net.minecraft.client.gui.screens.ReceivingLevelScreen'),
    Java.loadClass('net.minecraft.client.gui.screens.ConnectScreen'),
    Java.loadClass('net.minecraft.client.gui.screens.ProgressScreen'),
    Java.loadClass('net.minecraft.client.gui.screens.GenericMessageScreen')
  ]

  let screenOpened = true
  let tipIndex = -1
  let changedAt = 0
  let layout = null
  let layoutWidth = 0
  let intervalMillis = options.intervalSeconds * 1000
  let fadeMillis = options.fadeSeconds * 1000

  // 通过打开事件标记新界面；Rhino 不开放 Screen 继承的 Object.equals。
  NativeEvents.onEvent(ScreenOpening, () => {
    screenOpened = true
    layout = null
  })

  NativeEvents.onEvent(ScreenRenderPost, event => {
    if (tips.length === 0) return
    let screen = event.getScreen()
    let pause = screen instanceof PauseScreen
    if (pause) {
      if (!options.showPauseTips || !screen.showsPauseMenu()) return
    } else if (!options.showLoadingTips || !loadingScreens.some(type => screen instanceof type)) {
      return
    }

    // Mojang 标志和资源重载使用 Overlay，不在它们上面绘制。
    if (Client.getOverlay() !== null) return
    let now = Date.now()
    let elapsed = now - changedAt
    if (screenOpened || tipIndex < 0 || elapsed >= intervalMillis) {
      // 从其余提示中抽取，避免连续两次出现同一条。
      if (tipIndex < 0 || tips.length === 1) {
        tipIndex = Math.floor(Math.random() * tips.length)
      } else {
        let next = Math.floor(Math.random() * (tips.length - 1))
        tipIndex = next >= tipIndex ? next + 1 : next
      }
      screenOpened = false
      changedAt = now
      elapsed = 0
      layout = null
    }

    // 正弦曲线两端平缓；完整阅读后淡出，下一条从全透明开始淡入。
    let opacity = 1
    if (elapsed < fadeMillis) {
      opacity = (1 - Math.cos(Math.PI * elapsed / fadeMillis)) / 2
    } else if (elapsed > intervalMillis - fadeMillis) {
      opacity = (1 + Math.cos(Math.PI * (elapsed - intervalMillis + fadeMillis) / fadeMillis)) / 2
    }
    let alpha = Math.round(opacity * 255)
    // Font 会将 alpha 小于 4 的颜色当作不透明；跳过这些帧，避免闪白。
    if (alpha < 4) return
    let color = (alpha << 24) | 0xffffff

    let font = Client.font
    if (layout === null || layoutWidth !== screen.width) {
      let textWidth = Math.floor(screen.width * options.widthFraction)
      let title = Text.translate(options.titleKey)
        .withStyle(ChatFormatting.BOLD, ChatFormatting.UNDERLINE, ChatFormatting.YELLOW)
      layout = [font.split(Text.translate(tips[tipIndex]), textWidth), font.split(title, textWidth)]
      layoutWidth = screen.width
    }
    let graphics = event.getGuiGraphics()

    // 和 Tips 一样由底部向上排正文、标题；保留默认字号和文字阴影。
    let bottom = screen.height - options.margin
    let lineHeight = font.lineHeight + 1
    for (let lines of layout) {
      bottom -= lines.size() * lineHeight
      for (let i = 0; i < lines.size(); i++) {
        // 明确选用 FormattedCharSequence 重载，避免 Rhino 自动匹配产生歧义。
        graphics['drawString(net.minecraft.client.gui.Font,net.minecraft.util.FormattedCharSequence,int,int,int)'](
          font, lines.get(i), options.margin, bottom + i * lineHeight, color)
      }
      bottom -= 3
    }
  })
})()
