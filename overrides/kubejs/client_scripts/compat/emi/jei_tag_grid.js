(() => {
  if (!Platform.isLoaded('emi') || !Platform.isLoaded('jei')) return

  let InitPre = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$Init$Pre')
  let RecipeScreen = Java.loadClass('dev.emi.emi.screen.RecipeScreen')
  let JemiCategory = Java.loadClass('dev.emi.emi.jemi.JemiCategory')
  let JemiRecipe = Java.loadClass('dev.emi.emi.jemi.JemiRecipe')
  let TagCategory = Java.loadClass('mezz.jei.library.plugins.jei.tags.TagInfoRecipeCategory')
  let Services = Java.loadClass('mezz.jei.common.platform.Services')
  let IngredientGrid = Java.loadClass('dev.emi.emi.recipe.EmiSyntheticIngredientRecipe')
  let Alignment = Java.loadClass('dev.emi.emi.api.widget.TextWidget$Alignment')
  let Component = Java.loadClass('net.minecraft.network.chat.Component')
  let FieldUtils = Java.loadClass('org.apache.commons.lang3.reflect.FieldUtils')
  let LinkedHashMap = Java.loadClass('java.util.LinkedHashMap')
  let ArrayList = Java.loadClass('java.util.ArrayList')

  function addHeader(holder, tag) {
    let name = Services.PLATFORM.getRenderHelper().getName(tag)
    let id = Component.literal(tag.location().toString())
    let center = Math.floor(holder.getWidth() / 2)
    let width = holder.getWidth() - 32 // 两边留给 EMI 的翻页按钮
    function line(text, y, color) {
      let label = Client.font['plainSubstrByWidth(java.lang.String,int)'](text.getString(), width)
      holder['addText(net.minecraft.network.chat.Component,int,int,int,boolean)'](
        Component.literal(label), center, y, color, false).horizontalAlign(Alignment.CENTER)
    }
    line(name, 1, 0x404040)
    line(id, 11, 0x666666)
    let tooltip = new ArrayList()
    tooltip.add(name)
    tooltip.add(id)
    holder.addTooltipText(tooltip, 16, 0, width, 21)
  }

  // JEI 19.76 把所有展示格交给滚动网格定位。EMI 1.1.24 的 JEMI 在
  // ITextWidget.setPosition 处中断，留下的格子全部位于 (0, 0)。
  function tagGrid(recipe) {
    if (!(recipe instanceof JemiRecipe) || recipe.getInputs().isEmpty()) return recipe
    let ingredient = recipe.getInputs().get(0)
    return new JavaAdapter(IngredientGrid, {
      getCategory: () => recipe.getCategory(),
      getId: () => recipe.getId(),
      addWidgets: function(holder) {
        // 保留 EMI 的分页和可点击格子，仅把首个轮播格换成 JEI 的标签名和 ID。
        let first = holder.widgets.size()
        this.super$addWidgets(holder)
        holder.widgets['remove(int)'](first)
        addHeader(holder, recipe.recipe.getTag())
      }
    }, ingredient)
  }

  // 仅替换本次界面的标签页。配方管理器中的原始对象和用途索引保持不变。
  NativeEvents.onEvent(InitPre, event => {
    let screen = event.getScreen()
    if (!(screen instanceof RecipeScreen)) return
    let recipes = FieldUtils.readDeclaredField(screen, 'recipes', true)
    if (!recipes) return
    let copy = null
    let entries = recipes.entrySet().iterator()
    while (entries.hasNext()) {
      let entry = entries.next()
      let category = entry.getKey()
      if (!(category instanceof JemiCategory) || !(category.category instanceof TagCategory)) continue
      let list = entry.getValue()
      if (list.isEmpty() || !(list.get(0) instanceof JemiRecipe)) continue
      if (!copy) copy = new LinkedHashMap(recipes)
      let grids = new ArrayList()
      for (let i = 0; i < list.size(); i++) grids.add(tagGrid(list.get(i)))
      copy.put(category, grids)
    }
    if (copy) FieldUtils.writeDeclaredField(screen, 'recipes', copy, true)
  })
})()
