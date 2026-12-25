// priority: 1

/**
 * 服务器同步后，actionsFor(stack) 返回适用于该物品的条目。退出世界时清空。
 * describe(id) 和 hint(id) 返回本地化文本，找不到条目时返回 null。
 */
let letstogetherKnowledge = (() => {
  let Tag = Java.loadClass('net.minecraft.nbt.Tag')
  let KubeJSNet = Java.loadClass('dev.latvian.mods.kubejs.net.KubeJSNet')
  let Language = Java.loadClass('net.minecraft.locale.Language')

  let channel = 'letstogether:knowledge'
  let requestPayload = KubeJSNet.SEND_DATA_FROM_CLIENT.id()
  let actions = new Map()
  let requested = false

  NetworkEvents.dataReceived(channel, event => {
    let entries = event.data.getList('actions', Tag.TAG_COMPOUND)
    actions.clear()
    for (let i = 0; i < entries.size(); i++) {
      let entry = entries.getCompound(i)
      let id = entry.getString('id')
      let selector = entry.getString('appliesTo')
      let isTag = selector.startsWith('#')
      let item = ID.mc(isTag ? selector.slice(1) : selector)
      actions.set(id, {
        id: id,
        itemTag: isTag ? item : null,
        itemId: item.toString(),
        description: entry.getString('description'),
        discovered: entry.getBoolean('discovered')
      })
    }
    requested = true
  })

  ClientEvents.tick(event => {
    if (requested) return
    let player = event.player
    if (player === null ||
        !player.connection['hasChannel(net.minecraft.resources.ResourceLocation)'](requestPayload)) return
    player.sendData(channel, {})
    requested = true
  })

  ClientEvents.loggedOut(() => {
    actions.clear()
    requested = false
  })

  function actionsFor(stack) {
    let itemId = stack.getId()
    let matches = []
    for (let action of actions.values()) {
      let match = action.itemTag
        ? stack.hasTag(action.itemTag)
        : itemId === action.itemId
      if (match) matches.push(action)
    }
    return matches
  }

  function formatDescription(id, masked) {
    let action = actions.get(id)
    if (!action) return null

    // 在语言文件里用 |关键词| 标记高亮文字。提示会压缩两侧的遮罩，保留与关键词相邻的空白。
    let description = String(Language.getInstance().getOrDefault(action.description))
    let parts = description.split(/\|([^|]+)\|/)
    let text = Text.empty()
    for (let i = 0; i < parts.length; i++) {
      let part = parts[i]
      if (!part) continue
      let isKeyword = i % 2 === 1
      if (masked && !isKeyword) {
        part = part.replace(/\S(?:[^\r\n]*\S)?/g, hidden => {
          let length = Array.from(hidden.replace(/\s/g, '')).length
          return '█'.repeat(Math.min(4, Math.ceil(length / 2)))
        })
      }
      let segment = Text.literal(part)
      if (isKeyword) segment.withColor(0x5555FF)
      text['append(net.minecraft.network.chat.Component)'](segment)
    }
    return text
  }

  return {
    actionsFor,
    describe: id => formatDescription(id, false),
    hint: id => formatDescription(id, true)
  }
})()
