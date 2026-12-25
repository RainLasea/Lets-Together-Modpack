(() => {
  let KeyMapping = Java.loadClass('net.minecraft.client.KeyMapping')
  let InputConstants = Java.loadClass('com.mojang.blaze3d.platform.InputConstants')
  let KeyModifier = Java.loadClass('net.neoforged.neoforge.client.settings.KeyModifier')
  let LinkedHashSet = Java.loadClass('java.util.LinkedHashSet')
  let Objects = Java.loadClass('java.util.Objects')
  let ClientTickPre = Java.loadClass('net.neoforged.neoforge.client.event.ClientTickEvent$Pre')
  let ScreenInitPre = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$Init$Pre')

  function compileRules(entries) {
    return entries.map(entry => entry.startsWith('#') ? new RegExp('^(?:' + entry.slice(1) + ')$') : entry)
  }

  let keyRules = compileRules([
    '#quark\\.keybind\\..*',
    'key.playerlist',
    'key.firstperson.toggle',
    'key.sol_valheim.position',
    'key.fancytoasts.config_menu',
    'key.modernfix.config',
    'key.modmenu.open_menu',
    'key.kubejs.kubedex',
    'key.mc2_interactivefoliage.open_config',
    'tooltipoverhaul.binds.open_config',
    'key.immersiveoverlays.settings',
    'key.jade.config',
    'key.jade.show_recipes',
    'key.jade.show_uses',
    'iris.keybind.reload',
    'iris.keybind.shaderPackSelection',
    'iris.keybind.wireframe',
    '#key\\.shouldersurfing\\.(toggle|enter)_(first_person|third_person_front|third_person_back)',
    '#key\\.shouldersurfing\\.toggle_[xyz]_offset_presets'
  ])
  let categoryRules = compileRules([
    '#jei\\.key\\.category\\..*',
    '#quark\\.gui\\.keygroup\\..*'
  ])
  let hiddenMappings = new LinkedHashSet()
  let lastMappings = null

  function matches(rules, value) {
    let key = String(value)
    return rules.some(rule => typeof rule === 'string' ? rule === key : rule.test(key))
  }

  function applyRules() {
    let options = Client.options
    if (options === null) return
    let mappings = options.keyMappings

    if (!Objects.equals(lastMappings, mappings)) {
      let visible = []
      for (let i = 0; i < mappings.length; i++) {
        let mapping = mappings[i]
        if (matches(keyRules, mapping.getName()) || matches(categoryRules, mapping.getCategory())) {
          hiddenMappings.add(mapping)
        } else {
          visible.push(mapping)
        }
      }
      if (visible.length !== mappings.length) options.keyMappings = visible
      lastMappings = options.keyMappings
    }

    let changed = false
    let iterator = hiddenMappings.iterator()
    while (iterator.hasNext()) {
      let mapping = iterator.next()
      if (!mapping.isUnbound() || !KeyModifier.NONE.equals(mapping.getKeyModifier())) {
        mapping.setKeyModifierAndCode(KeyModifier.NONE, InputConstants.UNKNOWN)
        changed = true
      }
      mapping.setDown(false)
      while (mapping.consumeClick()) {}
    }
    if (changed) KeyMapping.resetMapping()
  }

  NativeEvents.onEvent(ClientTickPre, applyRules)
  NativeEvents.onEvent(ScreenInitPre, applyRules)
})()
