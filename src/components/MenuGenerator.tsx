import { useState } from 'react';
import { ChefHat, Flame, Loader2, Utensils, CheckCircle2, X } from 'lucide-react';
import { useIngredients } from '../hooks/useIngredients';
import { useApiKey } from '../hooks/useApiKey';
import type { DayMenu, Dish } from '../types';
import OpenAI from 'openai';
export function MenuGenerator() {
    const { ingredients, updateIngredient, removeIngredient } = useIngredients();
    const { apiKey } = useApiKey();
    const [isGenerating, setIsGenerating] = useState(false);
    const [menu, setMenu] = useState<DayMenu | null>(null);
    const [error, setError] = useState<string | null>(null);

    // Deduction Modal State
    const [cookingDish, setCookingDish] = useState<{ name: string, deductions: { id: string, name: string, currentQty: string, deductQty: string }[] } | null>(null);

    const generateMenu = async () => {
        setIsGenerating(true);
        setError(null);

        if (ingredients.length === 0) {
            setError("请先添加一些食材哦！");
            setIsGenerating(false);
            return;
        }

        if (!apiKey) {
            setError("请先在页面右上角（🔑 图标）配置您的 OpenAI API Key。");
            setIsGenerating(false);
            return;
        }

        try {
            const openai = new OpenAI({ apiKey: apiKey, dangerouslyAllowBrowser: true });

            // 优化：仅传递必要的极简字段(n: 名称, q: 数量, d: 过期天数) 以节省 Token
            const inventoryStr = JSON.stringify(ingredients.map(i => ({
                n: i.name,
                q: i.quantity,
                d: Math.ceil((new Date(i.expirationDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
            })));

            const systemPrompt = `你是一位专门为一家四口设计家常菜的主厨。
看一眼库存(n=名称,q=数量,d=离过期天数)生成午餐和晚餐。
强制要求：
1. 每顿饭的菜谱包含3个快手菜。
2. 满足2大人2小小孩。小孩不能吃辣,如果有辣的菜, 那个菜小孩就不能吃了. 每顿饭保证小孩们有2个能吃的菜。
3. 只能用：蒸锅, 炒锅, 煮锅, 空气炸锅, 烤箱, 高压锅。
4. 必须优先使用 'd' 最小的食材。
5. 绝不虚构库存外的主食、肉类或蔬菜。
6. 菜的种类可中餐可西餐。
7. 最重要：如果在库存中看到了特色调料（如麻婆豆腐料、火锅底料、芋儿鸡调料等），尽最大可能围绕这些调料包设计菜单，以实现最快的快手菜体验。
8. 全中文输出。

必须严格返回匹配以下TypeScript接口定义的纯JSON格式:
interface Dish {
    name: string; description: string; tools: string[]; prepTime: string; ingredientsUsed: string[]; 
}
interface DayMenu {
    lunch: Dish[];
    dinner: Dish[];
    reasoning: string;
}`;

            const response = await openai.chat.completions.create({
                model: "gpt-4o-mini", // 使用更便宜的 mini 模型
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: `库存:${inventoryStr} ` }
                ],
                response_format: { type: "json_object" }
            });

            const responseText = response.choices[0].message.content;
            if (!responseText) throw new Error("No response from OpenAI");

            const generatedMenu = JSON.parse(responseText) as DayMenu;
            setMenu(generatedMenu);

        } catch (err: any) {
            console.error(err);
            setError(err.message || "生成菜单失败，请重试。");
        } finally {
            setIsGenerating(false);
        }
    };

    const handleCookThis = (dish: Dish) => {
        // Find matching ingredients based on dish.ingredientsUsed
        const deductions: { id: string, name: string, currentQty: string, deductQty: string }[] = [];

        dish.ingredientsUsed.forEach(ingName => {
            // Find the best match in inventory
            let target = ingredients.find(i => i.name === ingName);
            if (!target) target = ingredients.find(i => i.name.includes(ingName));
            if (!target) {
                const matches = ingredients.filter(i => ingName.includes(i.name));
                if (matches.length > 0) target = matches.sort((a, b) => b.name.length - a.name.length)[0];
            }

            if (target) {
                // Default deduction proposal: Just extract the number from target quantity, or default to 1
                const numMatch = target.quantity.match(/[\d.]+/);
                const deductQty = numMatch ? '1' : target.quantity; // Propose 1 unit by default
                deductions.push({
                    id: target.id,
                    name: target.name,
                    currentQty: target.quantity,
                    deductQty: deductQty
                });
            }
        });

        setCookingDish({ name: dish.name, deductions });
    };

    const processDeductions = () => {
        if (!cookingDish) return;

        cookingDish.deductions.forEach(deduction => {
            const existing = ingredients.find(i => i.id === deduction.id);
            if (!existing) return;

            // Simple quantity replacement/deduction logic
            if (deduction.deductQty === existing.quantity || deduction.deductQty.toLowerCase() === 'all' || deduction.deductQty === '吃完') {
                removeIngredient(existing.id, `制作了 ${cookingDish.name}，消耗了全部 ${existing.name}`);
            } else {
                // Attempt to execute partial deduction like we do in InputAssistant
                try {
                    const currentNumMatch = existing.quantity.match(/[\d.]+/);
                    const currentUnitMatch = existing.quantity.match(/[^\d.\s]+/);
                    const deductNumMatch = deduction.deductQty.match(/[\d.]+/);

                    if (currentNumMatch && deductNumMatch) {
                        const currentNum = parseFloat(currentNumMatch[0]);
                        const deductNum = parseFloat(deductNumMatch[0]);

                        if (currentNum > deductNum) {
                            const newNum = currentNum - deductNum;
                            const newQtyStr = `${newNum}${currentUnitMatch ? currentUnitMatch[0] : ''}`;
                            updateIngredient(existing.id, { quantity: newQtyStr });
                            return; // Success
                        } else {
                            // If deduct >= current, remove it
                            removeIngredient(existing.id, `制作了 ${cookingDish.name}，消耗了最后剩余的 ${existing.name}`);
                            return;
                        }
                    }
                } catch (e) {
                    console.error("Deduction parse error", e);
                }

                // Fallback: If math fails, we just assume the user typed the NEW resulting quantity or just string replacement
                // For safety in this MVP, if it's not a clear number deduct, just don't delete entirely but update it. 
                // Or let them type the exact new amount remaining. 
                // Let's assume the input is the "amount to remove". If it's not parseable, we do nothing to be safe.
                console.warn("Could not parse deduction amount", deduction.deductQty);
            }
        });

        alert(`已为你扣减制作 ${cookingDish.name} 的相关库存！`);
        setCookingDish(null);
    };

    return (
        <div className="menu-generator glass-panel animate-fade-in" style={{ animationDelay: '0.2s' }}>
            <div className="generator-header flex-col">
                <div className="flex-row justify-between w-full" style={{ marginBottom: 'var(--spacing-md)' }}>
                    <h2><ChefHat className="text-gradient" /> 主厨推荐菜单</h2>
                    <button
                        className="btn btn-primary"
                        onClick={generateMenu}
                        disabled={isGenerating}
                    >
                        {isGenerating ? <><Loader2 size={18} className="spin" /> 思考中...</> : <><Flame size={18} /> 智能生成菜单</>}
                    </button>
                </div>
                <p className="subtitle">专为 2大2小 定制 • 快手菜 • 仅使用可用厨具</p>
            </div>

            {error && (
                <div className="error-banner">
                    {error}
                </div>
            )}

            {menu && !isGenerating && (
                <div className="menu-results animate-fade-in">
                    <div className="meal-card">
                        <div className="meal-header flex-row justify-between mb-sm">
                            <h3>午餐 ☀️</h3>
                        </div>
                        <div className="meal-dishes flex-col gap-md">
                            {menu.lunch.map((dish, i) => (
                                <div key={i} className="dish-item pb-sm border-b">
                                    <div className="flex-row justify-between w-full mb-sm">
                                        <h4>{dish.name}</h4>
                                        <div className="flex-row gap-sm">
                                            <span className="prep-time">{dish.prepTime}</span>
                                            <button
                                                className="btn-icon"
                                                title="我要做这道菜"
                                                onClick={() => handleCookThis(dish)}
                                                style={{ color: 'var(--color-primary)', border: '1px solid var(--color-primary)', padding: '2px 8px', borderRadius: '4px' }}
                                            >
                                                我要做
                                            </button>
                                        </div>
                                    </div>
                                    <p className="meal-desc">{dish.description}</p>
                                    <div className="meal-meta flex-col gap-sm mt-sm">
                                        <div><strong>烹饪厨具:</strong> {dish.tools.join(', ')}</div>
                                        <div><strong>使用食材:</strong> {dish.ingredientsUsed.join(', ')}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="meal-card mt-md">
                        <div className="meal-header flex-row justify-between mb-sm">
                            <h3>晚餐 🌙</h3>
                        </div>
                        <div className="meal-dishes flex-col gap-md">
                            {menu.dinner.map((dish, i) => (
                                <div key={i} className="dish-item pb-sm border-b">
                                    <div className="flex-row justify-between w-full mb-sm">
                                        <h4>{dish.name}</h4>
                                        <div className="flex-row gap-sm">
                                            <span className="prep-time">{dish.prepTime}</span>
                                            <button
                                                className="btn-icon"
                                                title="我要做这道菜"
                                                onClick={() => handleCookThis(dish)}
                                                style={{ color: 'var(--color-primary)', border: '1px solid var(--color-primary)', padding: '2px 8px', borderRadius: '4px' }}
                                            >
                                                我要做
                                            </button>
                                        </div>
                                    </div>
                                    <p className="meal-desc">{dish.description}</p>
                                    <div className="meal-meta flex-col gap-sm mt-sm">
                                        <div><strong>烹饪厨具:</strong> {dish.tools.join(', ')}</div>
                                        <div><strong>使用食材:</strong> {dish.ingredientsUsed.join(', ')}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="reasoning-box mt-md mt-sm gap-sm flex-row">
                        <Utensils size={18} className="text-muted" />
                        <p className="text-muted"><em>主厨的思考: {menu.reasoning}</em></p>
                    </div>
                </div>
            )}

            {!menu && !isGenerating && !error && (
                <div className="empty-state text-center mt-lg">
                    <ChefHat size={48} color="var(--color-border)" style={{ margin: '0 auto', marginBottom: '1rem' }} />
                    <p>点击上方按钮，基于您的冰箱库存获取 AI 定制菜谱！</p>
                </div>
            )}

            {/* Deduction Modal overlay */}
            {cookingDish && (
                <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div className="modal-content glass-panel" style={{ width: '90%', maxWidth: '400px', padding: '1.5rem', background: 'var(--color-panel)' }}>
                        <div className="flex-row justify-between mb-md">
                            <h3 style={{ margin: 0 }}>准备食材: {cookingDish.name}</h3>
                            <button className="btn-icon" onClick={() => setCookingDish(null)}><X size={20} /></button>
                        </div>

                        <p className="text-muted mb-md" style={{ fontSize: '0.9rem' }}>
                            请确认消耗数量。如果要用光该食材，可直接填写等同于当前数量的值。
                        </p>

                        {cookingDish.deductions.length === 0 ? (
                            <p className="empty-state mb-md">库存中没有找到匹配的食材。</p>
                        ) : (
                            <div className="deduction-list flex-col gap-sm mb-lg">
                                {cookingDish.deductions.map((ded, i) => (
                                    <div key={ded.id} className="deduction-item flex-row gap-sm align-center" style={{ background: 'var(--color-bg)', padding: '0.5rem', borderRadius: 'var(--radius-sm)' }}>
                                        <div style={{ flex: 1 }}>
                                            <strong>{ded.name}</strong>
                                            <div className="text-muted" style={{ fontSize: '0.8rem' }}>当前库存: {ded.currentQty}</div>
                                        </div>
                                        <div className="flex-row align-center gap-xs">
                                            <span>-</span>
                                            <input
                                                type="text"
                                                className="input-field"
                                                style={{ width: '60px', padding: '0.25rem' }}
                                                value={ded.deductQty}
                                                onChange={(e) => {
                                                    const newDeds = [...cookingDish.deductions];
                                                    newDeds[i].deductQty = e.target.value;
                                                    setCookingDish({ ...cookingDish, deductions: newDeds });
                                                }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="flex-row justify-end gap-sm">
                            <button className="btn btn-secondary" onClick={() => setCookingDish(null)}>取消</button>
                            <button className="btn btn-primary" onClick={processDeductions}>
                                <CheckCircle2 size={16} /> 确认消耗
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
