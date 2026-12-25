(() => {
  if (!Platform.isLoaded('farmersdelight')) return
  let PotMenu = Java.loadClass('vectorwing.farmersdelight.common.block.entity.container.CookingPotMenu')
  let PotRecipe = Java.loadClass('vectorwing.farmersdelight.common.crafting.CookingPotRecipe')
  let RecipeHolder = Java.loadClass('net.minecraft.world.item.crafting.RecipeHolder')
  let WeakHashMap = Java.loadClass('java.util.WeakHashMap')
  let stackApi = null
  if (Platform.isLoaded('dcstack')) stackApi = Java.loadClass('tfh.dcstack.api.DCStackHelper').INSTANCE

  let rules = letstogetherPotRules
  let channel = 'letstogether:cooking_pot'
  function ingredient(key) {
    return { tag: key.slice(1) }
  }

  // 原 ID 保留烹饪时间、容器、产量、经验、进度与配方书关联。展示最低组合即可。
  ServerEvents.recipes(event => {
    event.forEachRecipe({ type: 'farmersdelight:cooking' }, recipe => {
      let id = String(recipe.getId())
      let rule = rules.find(r => r.id === id)
      if (rule) recipe.merge({ ingredients: rule.need.map(ingredient) })
      else console.warn('[手动烹饪] 尚未定义选菜规则 ' + id)
    })
  })

  // 每个选择器只扫一遍六格。位掩码保留格子身份，防止一份卷心菜同时顶两份要求。
  function choose(inputs) {
    let masks = new Map()
    let size = inputs.length
    function mask(key) {
      if (Array.isArray(key)) return key.reduce((bits, part) => bits | mask(part), 0)
      if (masks.has(key)) return masks.get(key)
      let bits = 0
      for (let i = 0; i < size; i++) {
        let stack = inputs[i]
        if (key.startsWith('#') ? stack.hasTag(key.slice(1)) : String(stack.getId()) === key) bits |= 1 << i
      }
      masks.set(key, bits)
      return bits
    }
    function count(key) {
      let total = 0
      for (let bits = mask(key); bits; bits &= bits - 1) total++
      return total
    }
    function assign(slots, i, used) {
      if (i === slots.length) return true
      for (let free = slots[i] & ~used; free; free &= free - 1) {
        if (assign(slots, i + 1, used | (free & -free))) return true
      }
      return false
    }
    return rules.find(rule => {
      if (size < rule.need.length || mask(rule.ban)) return false
      let slots = rule.need.map(mask)
      if (slots.includes(0)) return false
      let allowed = slots.reduce((bits, slot) => bits | slot, mask(rule.extra))
      if (allowed !== (1 << size) - 1) return false
      for (let range of rule.limit) {
        let n = count(range[0])
        if (n < range[1] || n > range[2]) return false
      }
      for (let range of rule.ratio) {
        let n = count(range[0]) * 100
        if (n < range[1] * size || n > range[2] * size) return false
      }
      return assign(slots, 0, 0)
    })
  }

  function prepareBatch(holder, inputs, registries) {
    let recipe = holder.value()
    let output = recipe.getResultItem(registries)
    if (!output.has('minecraft:food')) return holder
    let result = global.letstogetherCookedMeal(output, inputs, recipe.getIngredients().size(), registries)
    let batch = new PotRecipe(recipe.getGroup(), recipe.getRecipeBookTab(), recipe.getIngredients(),
      result, recipe.getContainerOverride(), recipe.getExperience(), recipe.getCookTime())
    return new RecipeHolder(holder.id(), batch)
  }

  function matchRecipe(menu, server) {
    let inputs = []
    for (let i = 0; i < 6; i++) {
      let stack = menu.inventory.getStackInSlot(i)
      if (stack.isEmpty()) continue
      let top = stackApi ? stackApi.getPrimaryItem(stack) : null
      inputs.push(top && !top.isEmpty() ? top : stack)
    }
    let rule = choose(inputs)
    if (!rule) return null
    let found = server.getRecipeManager().byKey(ID.mc(rule.id))
    if (!found.isPresent() || !(found.get().value() instanceof PotRecipe)) return null
    return { holder: found.get(), inputs: inputs }
  }

  // 每格只算一份。只在食材种类变化时同步匹配结果，品质和实际用料在点击时重新读取。
  let lastInputs = new WeakHashMap()
  PlayerEvents.tick(event => {
    let player = event.player
    if (player.tickCount % 4 !== 0) return
    let menu = player.containerMenu
    if (!(menu instanceof PotMenu)) return
    let key = ''
    for (let i = 0; i < 6; i++) key += menu.inventory.getStackInSlot(i).getId() + '|'
    if (lastInputs.get(menu) === key) return
    lastInputs.put(menu, key)
    let ready = matchRecipe(menu, player.getServer()) !== null
    player.sendData(channel, { menu: menu.containerId, ready: ready })
  })

  NetworkEvents.dataReceived(channel, event => {
    let player = event.player
    let menu = player.containerMenu
    if (!(menu instanceof PotMenu) || event.data.getInt('menu') !== menu.containerId ||
        !player.isAlive() || player.isSpectator() || !menu.stillValid(player)) return
    let pot = menu.blockEntity
    if (pot.isRemoved() || player.level.getBlockEntity(pot.getBlockPos()) !== pot) return
    if (!menu.isHeated()) return
    let server = player.getServer()
    let match = matchRecipe(menu, server)
    if (match) pot.ltBegin(prepareBatch(match.holder, match.inputs, server.registryAccess()))
  })
})()
