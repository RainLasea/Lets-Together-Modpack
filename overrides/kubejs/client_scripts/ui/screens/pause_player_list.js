(() => {
  let PauseScreen = Java.loadClass('net.minecraft.client.gui.screens.PauseScreen')
  let PlayerTabOverlay = Java.loadClass('net.minecraft.client.gui.components.PlayerTabOverlay')
  let VanillaGuiLayers = Java.loadClass('net.neoforged.neoforge.client.gui.VanillaGuiLayers')
  let DisplaySlot = Java.loadClass('net.minecraft.world.scores.DisplaySlot')
  let RenderType = Java.loadClass('net.minecraft.world.scores.criteria.ObjectiveCriteria$RenderType')
  let ScoreHolder = Java.loadClass('net.minecraft.world.scores.ScoreHolder')
  let ScoreInfo = Java.loadClass('net.minecraft.world.scores.ReadOnlyScoreInfo')
  let StyledFormat = Java.loadClass('net.minecraft.network.chat.numbers.StyledFormat')
  let RenderLayerPre = Java.loadClass('net.neoforged.neoforge.client.event.RenderGuiLayerEvent$Pre')
  let ScreenRenderPost = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$Render$Post')

  NativeEvents.onEvent(RenderLayerPre, event => {
    if (VanillaGuiLayers.TAB_LIST.equals(event.getName())) event.setCanceled(true)
  })

  NativeEvents.onEvent(ScreenRenderPost, event => {
    let screen = event.getScreen()
    if (!(screen instanceof PauseScreen) || !screen.showsPauseMenu()) return

    let client = Client
    let connection = client.getConnection()
    if (client.getOverlay() !== null || client.level === null || connection === null) return

    let integratedServer = client.getSingleplayerServer()
    if (integratedServer !== null && !integratedServer.isPublished()) return

    let players = connection.getListedOnlinePlayers()
    if (players.isEmpty()) return

    let margin = 10
    let right = screen.width - margin
    let availableWidth = right - Math.floor(screen.width / 2) - 102 - margin
    if (availableWidth <= 0) return

    let tabList = client.gui.getTabList()
    let scoreboard = client.level.getScoreboard()
    let objective = scoreboard.getDisplayObjective(DisplaySlot.LIST)
    let hearts = objective !== null && RenderType.HEARTS.equals(objective.getRenderType())
    let scoreFormat = objective !== null && !hearts ? objective.numberFormatOrDefault(StyledFormat.PLAYER_LIST_DEFAULT) : null
    let font = client.font
    let columns = Math.ceil(Math.min(players.size(), 80) / PlayerTabOverlay.MAX_ROWS_PER_COL)
    let nameWidth = 0
    let scoreWidth = hearts ? 90 : 0
    let entries = players.iterator()
    while (entries.hasNext()) {
      let entry = entries.next()
      nameWidth = Math.max(nameWidth, font.width(tabList.getNameForDisplay(entry)))
      if (scoreFormat !== null) {
        let score = scoreboard.getPlayerScoreInfo(ScoreHolder.fromGameProfile(entry.getProfile()), objective)
        let width = font.width(ScoreInfo.safeFormatValue(score, scoreFormat))
        if (width > 0) scoreWidth = Math.max(scoreWidth, font.width(' ') + width)
      }
    }

    // 名称、计分、头像和延迟图标按原版列宽计入，留出列间距和背景边框。
    let headWidth = client.isLocalServer() || connection.getConnection().isEncrypted() ? 9 : 0
    let rowWidth = columns * (headWidth + nameWidth + scoreWidth + 13) + (columns - 1) * 5
    let listWidth = Math.max(rowWidth, Math.min(availableWidth, 100))
    let scale = Math.min(1, availableWidth / (listWidth + 2))
    // 原版以传入宽度居中，并预留 50 像素。移动中心点即可把列表放入菜单右侧。
    let renderWidth = listWidth + 50
    let graphics = event.getGuiGraphics()
    let pose = graphics.pose()
    pose.pushPose()
    try {
      pose.translate(right - scale * (Math.floor(renderWidth / 2) + Math.ceil(listWidth / 2) + 1), margin - 9 * scale, 0)
      pose.scale(scale, scale, 1)
      tabList.render(graphics, renderWidth, scoreboard, objective)
    } finally {
      pose.popPose()
    }
  })
})()
