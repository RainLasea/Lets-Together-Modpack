ServerEvents.recipes(event => {
  let recipeId = 'quark:oddities/crafting/backpack'
  event.remove({ id: recipeId })
  event.shaped('quark:backpack', ['LLL', 'LCL', 'LIL'], {
    L: 'minecraft:leather',
    C: '#c:chests/wooden',
    I: 'minecraft:iron_ingot'
  }).id(recipeId)
})
