import java.util.*;
import java.util.jar.JarFile;
import java.util.function.BiFunction;
import java.util.function.BiPredicate;
import dev.emi.emi.api.stack.*;
import dev.emi.emi.api.widget.SlotWidget;
import dev.emi.emi.api.widget.WidgetHolder;
import mezz.jei.api.gui.builder.IRecipeLayoutBuilder;
import mezz.jei.api.gui.builder.IRecipeSlotBuilder;
import mezz.jei.api.gui.ingredient.IRecipeSlotDrawable;
import mezz.jei.api.recipe.IFocusGroup;
import mezz.jei.api.recipe.RecipeIngredientRole;
import mezz.jei.common.gui.elements.DrawableText;
import mezz.jei.common.gui.elements.HighResolutionDrawable;
import net.minecraft.client.Minecraft;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.crafting.Ingredient;
import org.objectweb.asm.*;
import org.objectweb.asm.commons.*;
import org.objectweb.asm.tree.*;

// 只替换农夫乐事的展示层。服务端同步的最低组合就是分母，配方转移仍需原来的每一格。
public class RecipeDisplayPatch implements Opcodes {
    static class Common {
        static BiFunction<ItemStack, ItemStack[], ItemStack> ltPreview;

        public static void ltSetPreview(BiFunction<ItemStack, ItemStack[], ItemStack> preview) {
            ltPreview = preview;
        }

        static <T> List<List<Integer>> ltGroups(List<T> inputs, BiPredicate<T, T> equal) {
            List<List<Integer>> groups = new ArrayList<>();
            outer: for (int i = 0; i < inputs.size(); i++) {
                for (List<Integer> group : groups) {
                    if (equal.test(inputs.get(group.getFirst()), inputs.get(i))) {
                        group.add(i);
                        continue outer;
                    }
                }
                groups.add(new ArrayList<>(List.of(i)));
            }
            return groups;
        }

        static String ltPercent(int count, int total) {
            return Math.round(count * 100f / total) + "%";
        }
    }

    static class Jei extends Common {
        // JEI 更换标签的当前展示项时会清除上次的显示覆盖并调用此方法。
        // 只覆盖成品的显示栈，配方索引、焦点匹配和一键转移仍使用原始物品。
        public void onDisplayedIngredientsUpdate(Object recipe, List<IRecipeSlotDrawable> slots, IFocusGroup focus) {
            if (ltPreview == null) return;
            List<ItemStack> inputs = new ArrayList<>();
            for (var slot : slots) {
                if (slot.getRole() != RecipeIngredientRole.INPUT) continue;
                var input = slot.getDisplayedItemStack();
                if (input.isEmpty()) return;
                inputs.add(input.get());
            }
            if (inputs.isEmpty()) return;
            ItemStack preview = null;
            for (var slot : slots) {
                if (slot.getRole() != RecipeIngredientRole.OUTPUT) continue;
                if (preview == null) {
                    var output = slot.getItemStacks().findFirst();
                    if (output.isEmpty()) return;
                    preview = ltPreview.apply(output.get(), inputs.toArray(new ItemStack[0]));
                }
                slot.createDisplayOverrides().addItemStack(preview);
            }
        }

        static int ltSlots(List<Ingredient> inputs, IRecipeLayoutBuilder builder, int originalSlot) {
            if (originalSlot != 0) return 0;
            int index = 0;
            for (var group : ltGroups(inputs, Ingredient::equals)) {
                int x = index % 3 * 18 + 1, y = index / 3 * 18 + 1;
                String percent = ltPercent(group.size(), inputs.size());
                int width = percent.length() * 6;
                var label = new HighResolutionDrawable(new DrawableText(percent, width, 10, 0xffffffff), 2);
                // 重复份量共用同一个位置，关联轮换项，保留 JEI 转移所需的输入槽数。
                List<IRecipeSlotBuilder> linked = new ArrayList<>();
                for (int slot : group) {
                    var input = builder.addInputSlot(x, y);
                    input.addIngredients(inputs.get(slot));
                    input.setOverlay(label, 16 - width / 2, 11);
                    linked.add(input);
                }
                if (linked.size() > 1) builder.createFocusLink(linked);
                index++;
            }
            return 0;
        }
    }

    static class Emi extends Common {
        // 这两个字段由 CookingPotEmiRecipe 提供。
        private List<EmiIngredient> inputs;
        private EmiStack output;

        // EMI 的标签展示第一个代表物品，候选列表按整秒轮换。
        private EmiStack ltOutput() {
            long second = System.currentTimeMillis() / 1000L;
            ItemStack[] stacks = new ItemStack[inputs.size()];
            for (int i = 0; i < inputs.size(); i++) {
                EmiIngredient current = inputs.get(i);
                while (current instanceof ListEmiIngredient group) {
                    var items = group.getIngredients();
                    if (items.isEmpty()) return output;
                    current = items.get((int) (second % items.size()));
                }
                if (current.getEmiStacks().isEmpty()) return output;
                stacks[i] = current.getEmiStacks().getFirst().getItemStack();
            }
            return EmiStack.of(ltPreview.apply(output.getItemStack(), stacks));
        }

        private SlotWidget addSlot(WidgetHolder widgets, EmiIngredient stack, int x, int y) {
            if (stack == output && ltPreview != null) {
                for (EmiIngredient input : inputs) {
                    if (input instanceof ListEmiIngredient)
                        return widgets.addGeneratedSlot(random -> ltOutput(), 0, x, y).drawBack(false);
                }
                stack = ltOutput();
            }
            return widgets.addSlot(stack, x, y).drawBack(false);
        }

        static int ltSlots(List<EmiIngredient> inputs, WidgetHolder widgets, int originalSlot) {
            if (originalSlot != 0) return 0;
            int index = 0;
            for (var group : ltGroups(inputs, EmiIngredient::areEqual)) {
                int x = index % 3 * 18, y = index / 3 * 18;
                String percent = ltPercent(group.size(), inputs.size());
                widgets.addSlot(inputs.get(group.getFirst()), x, y).drawBack(false);
                widgets.addDrawable(x, y, 18, 18, (graphics, mouseX, mouseY, delta) -> {
                    var font = Minecraft.getInstance().font;
                    graphics.pose().pushPose();
                    graphics.pose().translate(17f, 12f, 230f);
                    graphics.pose().scale(0.5f, 0.5f, 1f);
                    graphics.drawString(font, percent, -font.width(percent), 0, 0xffffffff, true);
                    graphics.pose().popPose();
                });
                index++;
            }
            return 0;
        }
    }

    static void build(String file) throws Exception {
        try (JarFile jar = new JarFile(file)) {
            patch(jar, "jei/category/CookingRecipeCategory", "setRecipe", "Jei");
            patch(jar, "emi/recipe/CookingPotEmiRecipe", "addWidgets", "Emi");
        }
    }

    static void patch(JarFile jar, String path, String entry, String template) throws Exception {
        ClassNode node = new ClassNode();
        String name = "vectorwing/farmersdelight/integration/" + path;
        new ClassReader(jar.getInputStream(jar.getJarEntry(name + ".class"))).accept(node, 0);
        byte[] base = CookingPotPatch.write(node);
        var remapper = new SimpleRemapper(Map.of("RecipeDisplayPatch$Common", name, "RecipeDisplayPatch$" + template, name));
        for (String part : List.of("Common", template)) {
            ClassNode source = new ClassNode();
            var stream = RecipeDisplayPatch.class.getResourceAsStream("RecipeDisplayPatch$" + part + ".class");
            new ClassReader(stream).accept(new ClassRemapper(source, remapper), 0);
            source.fields.stream().filter(f -> f.name.startsWith("lt")).forEach(node.fields::add);
            for (MethodNode m : source.methods) {
                if (m.name.equals("<init>")) continue;
                if (m.name.equals("addSlot")) {
                    MethodNode original = CookingPotPatch.method(node, m.name);
                    if (!original.desc.equals(m.desc)) throw new IllegalStateException(original.desc);
                    node.methods.remove(original);
                }
                node.methods.add(m);
            }
        }
        // 在原输入循环第一次读取 size 时登记分组槽，返回 0 跳过旧输入布局。
        // 容器、箭头、烹饪时间与经验控件不变。
        MethodNode layout = node.methods.stream().filter(m -> m.name.equals(entry) && (m.access & ACC_BRIDGE) == 0)
            .findFirst().orElseThrow();
        MethodNode slots = CookingPotPatch.method(node, "ltSlots");
        int calls = 0;
        for (AbstractInsnNode insn : layout.instructions.toArray()) {
            if (insn instanceof MethodInsnNode call && call.name.equals("size") && call.desc.equals("()I")) {
                layout.instructions.insertBefore(call, new VarInsnNode(ALOAD, 1));
                layout.instructions.insertBefore(call, new VarInsnNode(ILOAD, template.equals("Jei") ? 11 : 5));
                layout.instructions.set(call, new MethodInsnNode(INVOKESTATIC, name, slots.name, slots.desc, false));
                calls++;
            }
        }
        if (calls != 1) throw new IllegalStateException(name + " input loop changed");
        layout.maxStack += 2;
        CookingPotPatch.save(node, base);
    }
}
