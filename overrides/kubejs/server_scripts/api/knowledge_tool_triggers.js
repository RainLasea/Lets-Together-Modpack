// priority: 1

/** 加载知识条目时用 ids 筛选工具操作，再调用一次 register 监听方块变化。 */
let letstogetherKnowledgeToolTriggers = (() => {
  let Objects = Java.loadClass('java.util.Objects')
  let ItemAbilities = Java.loadClass('net.neoforged.neoforge.common.ItemAbilities')
  let ToolModification = Java.loadClass('net.neoforged.neoforge.event.level.BlockEvent$BlockToolModificationEvent')
  let EventPriority = Java.loadClass('net.neoforged.bus.api.EventPriority')
  let hasNoMansLand = Platform.isLoaded('nomansland')
  let paths = ID.mc('nomansland:paths')

  let triggers = [
    { id: 'action:strip_log', ability: ItemAbilities.AXE_STRIP, blockTag: 'minecraft:logs' },
    { id: 'action:scrape_copper', ability: ItemAbilities.AXE_SCRAPE },
    { id: 'action:remove_wax', ability: ItemAbilities.AXE_WAX_OFF },
    {
      id: 'action:make_path',
      ability: ItemAbilities.SHOVEL_FLATTEN,
      directResult: state => state.id === 'minecraft:dirt_path' || (hasNoMansLand && state.hasTag(paths))
    },
    {
      id: 'action:till_soil',
      ability: ItemAbilities.HOE_TILL,
      directResult: state => state.id === 'minecraft:farmland'
    }
  ]

  function register(actions, isDiscovered, discover) {
    let pending = []
    let byAbility = new Map()
    let directConversions = []
    for (let trigger of triggers) {
      let matchingActions = actions.filter(action => action.trigger === trigger.id)
      if (matchingActions.length === 0) continue
      let entry = { trigger, actions: matchingActions }
      byAbility.set(trigger.ability.name(), entry)
      if (trigger.directResult) directConversions.push(entry)
    }

    function applicableActions(entry, player, stack) {
      return entry.actions.filter(action => {
        let matches = action.itemTag ? stack.hasTag(action.itemTag) : stack.id === action.itemId
        return matches && !isDiscovered(player, action)
      })
    }

    function queue(player, level, position, actions, wasApplied) {
      pending.push({ playerId: player.uuid, level, position: position.immutable(), actions, wasApplied })
    }

    if (directConversions.length > 0 && (hasNoMansLand || Platform.isLoaded('trmt'))) {
      let RightClickBlock = Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$RightClickBlock')

      // No Man's Land 在右键事件里直接改地形，TRMT 的侵蚀方块也会跳过工具修改事件。
      NativeEvents.onEvent(EventPriority.HIGHEST, RightClickBlock, event => {
        let player = event.getEntity()
        if (!player.isServerPlayer() || player.isSpectator()) return

        let stack = event.getItemStack()
        for (let entry of directConversions) {
          let trigger = entry.trigger
          if (!stack.canPerformAction(trigger.ability)) continue
          let applicable = applicableActions(entry, player, stack)
          if (applicable.length === 0) continue

          let level = event.getLevel()
          let position = event.getPos()
          let original = level.getBlockState(position)
          if (hasNoMansLand && original.canBeReplaced()) {
            position = position.below()
            original = level.getBlockState(position)
          }
          if (trigger.directResult(original)) continue
          queue(player, level, position, applicable, trigger.directResult)
        }
      })
    }

    NativeEvents.onEvent(EventPriority.LOWEST, ToolModification, event => {
      let player = event.getPlayer()
      if (player === null || !player.isServerPlayer() || event.isCanceled() || event.isSimulated()) return

      let ability = event.getItemAbility()
      let entry = byAbility.get(ability.name())
      if (!entry) return
      let original = event.getState()
      let blockTag = entry.trigger.blockTag
      if (blockTag && !original.hasTag(blockTag)) return

      let applicable = applicableActions(entry, player, event.getHeldItemStack())
      if (applicable.length === 0) return

      let context = event.getContext()
      let result = event.getFinalState()
      // NeoForge 发布事件后才调用方块的默认工具逻辑。模拟可取得结果而不生成掉落物。
      if (Objects.equals(result, original)) {
        result = original.getBlock().getToolModifiedState(original, context, ability, true)
      }
      if (result === null || Objects.equals(result, original)) return

      // 邻居更新可能重算楼梯形状等属性，换方块时按方块 ID 确认。
      let resultId = result.id
      let wasApplied = resultId !== original.id
        ? actual => actual.id === resultId
        : actual => Objects.equals(actual, result)
      queue(player, context.getLevel(), event.getPos(), applicable, wasApplied)
    })

    ServerEvents.tick(event => {
      if (pending.length === 0) return

      let attempts = pending
      pending = []
      let players = event.getServer().getPlayerList()
      // 工具事件先于方块更新，等本 tick 结束再确认操作结果。
      for (let attempt of attempts) {
        let actual = attempt.level.getBlockState(attempt.position)
        if (!attempt.wasApplied(actual)) continue
        let player = players.getPlayer(attempt.playerId)
        if (player !== null) discover(player, attempt.actions)
      }
    })
  }

  return { ids: new Set(triggers.map(trigger => trigger.id)), register }
})()
