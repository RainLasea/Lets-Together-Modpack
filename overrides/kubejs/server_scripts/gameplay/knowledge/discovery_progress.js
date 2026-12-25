(() => {
  let DatapackSyncEvent = Java.loadClass('net.neoforged.neoforge.event.OnDatapackSyncEvent')
  let AdvancementProgressEvent = Java.loadClass('net.neoforged.neoforge.event.entity.player.AdvancementEvent$AdvancementProgressEvent')
  let KubeJSNet = Java.loadClass('dev.latvian.mods.kubejs.net.KubeJSNet')
  let channel = 'letstogether:knowledge'
  let responsePayload = KubeJSNet.SEND_DATA_FROM_SERVER.id()
  let path = 'kubejs/data/letstogether/knowledge/actions.json'
  let toolTriggers = letstogetherKnowledgeToolTriggers
  let actions = JSON.parse(JsonIO.readString(path))
  let ids = new Set()
  let criteriaByAdvancement = new Map()
  let toolActions = []

  if (!Array.isArray(actions)) throw new Error(path + ' 须包含知识事件数组')
  for (let action of actions) {
    let trigger = action && action.trigger
    let isToolAction = toolTriggers.ids.has(trigger)
    if (!action || typeof action.id !== 'string' || !/^[a-z0-9_.-]+$/.test(action.id) ||
        ids.has(action.id) || (!isToolAction && (!trigger || typeof trigger.trigger !== 'string')) ||
        typeof action.appliesTo !== 'string' || !action.appliesTo ||
        typeof action.description !== 'string' || !action.description) {
      throw new Error(path + ' 中的知识事件定义无效：' + JSON.stringify(action))
    }
    ids.add(action.id)
    let isTag = action.appliesTo.startsWith('#')
    let item = ID.mc(isTag ? action.appliesTo.slice(1) : action.appliesTo)
    action.itemTag = isTag ? item : null
    action.itemId = item.toString()

    // 旧条目可指定原有进度和判据，以读取存档里的发现记录。
    action.advancementId = ID.mc(action.advancement || 'letstogether:knowledge/' + action.id)
    action.criterion = action.criterion || 'discover'
    // 原版进度条件沿用数据包格式。工具事件在确认方块变化后授予进度。
    action.criterionDefinition = isToolAction ? { trigger: 'minecraft:impossible' } : trigger
    if (isToolAction) toolActions.push(action)
    let advancementId = action.advancementId.toString()
    if (criteriaByAdvancement.has(advancementId)) {
      throw new Error(path + ' 重复使用进度 ' + advancementId)
    }
    criteriaByAdvancement.set(advancementId, action.criterion)
  }

  ServerEvents.generateData('after_mods', event => {
    for (let action of actions) {
      event.json(action.advancementId.withPrefix('advancement/'), {
        criteria: { [action.criterion]: action.criterionDefinition }
      })
    }
  })

  function isDiscovered(player, action) {
    let advancement = player.getServer().getAdvancements().get(action.advancementId)
    return advancement !== null && player.getAdvancements().getOrStartProgress(advancement).isDone()
  }

  function sendKnowledge(player) {
    let connection = player.connection
    if (connection === null ||
        !connection['hasChannel(net.minecraft.resources.ResourceLocation)'](responsePayload)) return

    player.sendData(channel, {
      actions: actions.map(action => ({
        id: action.id,
        appliesTo: action.appliesTo,
        description: action.description,
        discovered: isDiscovered(player, action)
      }))
    })
  }

  function discover(player, discoveredActions) {
    let advancements = player.getServer().getAdvancements()
    let progress = player.getAdvancements()
    for (let action of discoveredActions) {
      let advancement = advancements.get(action.advancementId)
      if (advancement !== null) progress.award(advancement, action.criterion)
    }
  }

  NativeEvents.onEvent(DatapackSyncEvent, event => event.getRelevantPlayers().forEach(sendKnowledge))
  NativeEvents.onEvent(AdvancementProgressEvent, event => {
    // 工具发现和 /advancement 修改的是同一份进度。
    let id = event.getAdvancement().id().toString()
    if (criteriaByAdvancement.get(id) === event.getCriterionName()) sendKnowledge(event.entity)
  })
  NetworkEvents.dataReceived(channel, event => sendKnowledge(event.player))
  if (toolActions.length > 0) toolTriggers.register(toolActions, isDiscovered, discover)
})()
