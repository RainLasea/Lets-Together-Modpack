ServerEvents.recipes(event => {
  event.forEachRecipe([
    { type: 'minecraft:smelting' },
    { type: 'minecraft:blasting' }
  ], recipe => {
    let category = recipe.json.get('category')
    if ((category !== null && category.isJsonPrimitive() && category.getAsString() === 'food') ||
        (recipe.getOriginalRecipe() !== null && recipe.getOriginalRecipeResult().has('minecraft:food'))) {
      recipe.remove()
    }
  })
})
